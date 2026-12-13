"""YouTube publisher: OAuth refresh + chunked resumable upload via the Data API v3.

Connection secret (encrypted): {"refresh_token", "client_id", "client_secret"}.
Connection metadata (non-secret): {"channel_title", ...} - optional display info.

Upload strategy mirrors the uploadAutomation reference script (`_resumable_upload`):
the file is sent in chunks to the resumable session URL. A chunk that lands on a
transient HTTP 5xx or a dropped connection is retried with exponential backoff
and jitter (max 10 attempts). After a dropped connection the session is queried
with `Content-Range: bytes */total` so the upload resumes from the byte the API
actually received, instead of restarting the whole video.

As far as we know, uploads from unaudited Google Cloud projects can be forced
into private mode; that is a README-level caveat, not something the code can fix.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Callable
from typing import Any

import httpx

from ..errors import PublishError
from ..models import DownloadedVideo
from .base import PublishResult, is_retriable, parse_secret_json, retry_wait_seconds  # noqa: F401

log = logging.getLogger(__name__)

TOKEN_URL = "https://oauth2.googleapis.com/token"
UPLOAD_BASE = "https://www.googleapis.com/upload/youtube/v3/videos"

# 1 MiB chunks like the reference script (YOUTUBE_CHUNK_SIZE). A multiple of
# 256 KiB is required by the API except for the final chunk.
CHUNK_SIZE = 1024 * 1024
MAX_RETRIES = 10


class YouTubePublisher:
    platform = "youtube"

    def __init__(
        self,
        refresh_token: str,
        client_id: str,
        client_secret: str,
        *,
        timeout: float = 600.0,
        chunk_size: int = CHUNK_SIZE,
        max_retries: int = MAX_RETRIES,
        transport: httpx.BaseTransport | None = None,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._refresh_token = refresh_token
        self._client_id = client_id
        self._client_secret = client_secret
        self._chunk_size = chunk_size
        self._max_retries = max_retries
        self._sleep = sleep
        self._client = httpx.Client(timeout=timeout, transport=transport)
        self._access_token: str | None = None
        self._token_expires_at = 0.0

    def close(self) -> None:
        self._client.close()

    @classmethod
    def from_connection(cls, secret: str, metadata: dict[str, Any]) -> YouTubePublisher:
        parsed = parse_secret_json(
            secret, platform="youtube", fields=("refresh_token", "client_id", "client_secret")
        )
        return cls(parsed["refresh_token"], parsed["client_id"], parsed["client_secret"])

    # ------------------------------------------------------------------ API ---
    def publish(self, video: DownloadedVideo, *, title: str, description: str) -> PublishResult:
        token = self._access_token_or_refresh()
        init = self._client.post(
            UPLOAD_BASE,
            params={"uploadType": "resumable", "part": "snippet,status"},
            headers={
                "Authorization": f"Bearer {token}",
                "X-Upload-Content-Length": str(video.size_bytes),
                "X-Upload-Content-Type": "video/mp4",
            },
            json={
                "snippet": {
                    "title": title[:100],
                    "description": description[:5000],
                    "categoryId": "22",  # People & Blogs
                },
                "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False},
            },
        )
        if init.status_code >= 400:
            raise PublishError(
                f"youtube upload init failed (HTTP {init.status_code}): "
                f"{self._api_reason(init)}"
            )
        session_url = init.headers.get("Location")
        if not session_url:
            raise PublishError("youtube upload init returned no session URL")
        body = self._upload_chunks(session_url, video.path, video.size_bytes)
        video_id = str(body.get("id") or "")
        if not video_id:
            raise PublishError("youtube upload returned no video id")
        return PublishResult(
            external_id=video_id, external_url=f"https://youtu.be/{video_id}"
        )

    # ------------------------------------------------------------- internals --
    def _upload_chunks(self, session_url: str, path: str, total: int) -> dict[str, Any]:
        """Chunked resumable upload with retry + resume, like the reference script."""
        start = 0
        attempt = 0
        with open(path, "rb") as fh:  # noqa: SIM115 - chunks are streamed from the handle
            while start < total:
                end = min(start + self._chunk_size, total) - 1
                fh.seek(start)
                chunk = fh.read(end - start + 1)
                try:
                    response: httpx.Response | None = self._client.put(
                        session_url,
                        content=chunk,
                        headers={
                            "Content-Type": "video/mp4",
                            "Content-Length": str(len(chunk)),
                            "Content-Range": f"bytes {start}-{end}/{total}",
                        },
                    )
                except httpx.TransportError as exc:
                    response = None
                    network_error = str(exc)
                if response is not None:
                    if response.status_code in (200, 201):
                        try:
                            parsed: Any = response.json()
                        except ValueError as exc:
                            raise PublishError(
                                "youtube upload returned a non-JSON body"
                            ) from exc
                        if not isinstance(parsed, dict):
                            raise PublishError("youtube upload returned an unexpected body")
                        return parsed
                    if response.status_code == 308:
                        start = self._next_offset(response, start, total)
                        attempt = 0
                        continue
                    if not is_retriable(response.status_code):
                        raise PublishError(
                            f"youtube chunk upload failed (HTTP {response.status_code}): "
                            f"{self._api_reason(response)}"
                        )
                    failure = f"HTTP {response.status_code}: {self._api_reason(response)}"
                else:
                    failure = f"network error: {network_error}"
                attempt += 1
                if attempt > self._max_retries:
                    raise PublishError(
                        f"youtube chunk upload failed after {self._max_retries} retries: "
                        f"{failure}"
                    )
                wait = retry_wait_seconds(attempt - 1)
                log.debug(
                    "youtube chunk retry %d/%d in %.1fs: %s",
                    attempt, self._max_retries, wait, failure,
                )
                self._sleep(wait)
                # After a possible partial receive, ask the session where to
                # resume instead of replaying from the same offset blindly.
                start = self._resume_offset(session_url, total, start)
        raise PublishError("youtube upload session closed before the file was fully sent")

    @staticmethod
    def _next_offset(response: httpx.Response, start: int, total: int) -> int:
        """Parse `Range: bytes=0-N` from a 308 to find the next byte to send."""
        rng = response.headers.get("Range") or ""
        if rng.startswith("bytes=") and "-" in rng:
            try:
                return int(rng.split("=", 1)[1].split("-", 1)[1]) + 1
            except ValueError:
                pass
        return start

    def _resume_offset(self, session_url: str, total: int, fallback: int) -> int:
        """Ask the resumable session how many bytes it already has."""
        response = self._client.put(
            session_url,
            headers={"Content-Range": f"bytes */{total}"},
        )
        if response.status_code == 308:
            return self._next_offset(response, fallback, total)
        if response.status_code in (200, 201):
            # Session actually completed; keep fallback so the loop reads the
            # final response on the next iteration? It cannot - treat as done.
            raise PublishError("youtube upload session completed unexpectedly mid-retry")
        return fallback

    @staticmethod
    def _api_reason(response: httpx.Response) -> str:
        """Best-effort Google API error reason — without it the logs can't say why."""
        try:
            body = response.json()
        except ValueError:
            return (response.text or "no response body")[:300]
        err = body.get("error") if isinstance(body, dict) else None
        if not isinstance(err, dict):
            return str(body)[:300]
        details = err.get("errors") or []
        reason = ""
        if details and isinstance(details, list):
            reason = str(details[0].get("reason") or "")
        message = str(err.get("message") or reason or "unknown API error")
        return message[:300]

    def _access_token_or_refresh(self) -> str:
        if self._access_token and time.monotonic() < self._token_expires_at:
            return self._access_token
        response = self._client.post(
            TOKEN_URL,
            data={
                "grant_type": "refresh_token",
                "refresh_token": self._refresh_token,
                "client_id": self._client_id,
                "client_secret": self._client_secret,
            },
        )
        if response.status_code >= 400:
            raise PublishError(
                f"youtube token refresh failed (HTTP {response.status_code}): "
                f"{self._api_reason(response)}"
            )
        try:
            body = response.json()
        except ValueError as exc:
            raise PublishError("youtube token endpoint returned a non-JSON body") from exc
        token = body.get("access_token")
        if not token:
            raise PublishError("youtube token endpoint returned no access_token")
        self._access_token = str(token)
        self._token_expires_at = time.monotonic() + max(60, int(body.get("expires_in", 3600)) - 60)
        return self._access_token
