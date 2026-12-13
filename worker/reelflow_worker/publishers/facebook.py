"""Facebook publisher: page video upload via the Graph API.

Connection secret (encrypted): {"access_token"} - a page token with publish scope.
Connection metadata (non-secret): {"page_id"}.

Optionally the secret may also carry {"user_token", "app_id", "app_secret"} (a
long-lived user token plus app credentials). When present, the publisher mirrors
the uploadAutomation MetaTokenManager: a page token dying with Graph code 190 is
refreshed automatically (fb_exchange_token -> new long-lived user token ->
/{user_id}/accounts -> page token), and the rotated secret is persisted back.

Upload strategy mirrors the reference script's `_resumable_upload`: the video is
sent as chunks through a Graph resumable session (upload_phase=start/transfer/
finish), so large files no longer die in one giant multipart POST. Retriable
chunk failures are retried with exponential backoff and jitter.
"""

from __future__ import annotations

import json
import logging
import time
from collections.abc import Callable
from typing import Any

import httpx

from ..errors import PublishError
from ..models import DownloadedVideo
from .base import PublishResult, graph_error, is_retriable, parse_secret_json, retry_wait_seconds

log = logging.getLogger(__name__)

GRAPH = "https://graph.facebook.com/v21.0"

# 4 MiB chunks like the reference script (FacebookUploader.CHUNK_SIZE).
CHUNK_SIZE = 4 * 1024 * 1024
MAX_RETRIES = 5

TOKEN_EXPIRED_CODE = 190  # Graph "invalid/expired token" - the refresh trigger


class FacebookPublisher:
    platform = "facebook"

    def __init__(
        self,
        access_token: str,
        page_id: str,
        *,
        user_token: str = "",
        app_id: str = "",
        app_secret: str = "",
        secret_saver: Callable[[str], None] | None = None,
        timeout: float = 600.0,
        chunk_size: int = CHUNK_SIZE,
        max_retries: int = MAX_RETRIES,
        transport: httpx.BaseTransport | None = None,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._page_id = page_id
        self._access_token = access_token
        self._user_token = user_token
        self._app_id = app_id
        self._app_secret = app_secret
        self._secret_saver = secret_saver
        self._chunk_size = chunk_size
        self._max_retries = max_retries
        self._sleep = sleep
        self._client = httpx.Client(base_url=GRAPH, timeout=timeout, transport=transport)

    def close(self) -> None:
        self._client.close()

    @classmethod
    def from_connection(
        cls,
        secret: str,
        metadata: dict[str, Any],
        secret_saver: Callable[[str], None] | None = None,
    ) -> FacebookPublisher:
        parsed = parse_secret_json(secret, platform="facebook", fields=("access_token",))
        page_id = str(metadata.get("page_id") or "")
        if not page_id:
            raise ValueError("facebook connection metadata is missing: page_id")
        return cls(
            parsed["access_token"],
            page_id,
            user_token=str(parsed.get("user_token") or ""),
            app_id=str(parsed.get("app_id") or ""),
            app_secret=str(parsed.get("app_secret") or ""),
            secret_saver=secret_saver,
        )

    # ------------------------------------------------------------------ API ---
    def publish(self, video: DownloadedVideo, *, title: str, description: str) -> PublishResult:
        video_id, session_id = self._start_session(video.size_bytes)
        self._transfer_chunks(video.path, video.size_bytes, session_id)
        final_id = self._finish_session(session_id, title, description, video_id)
        return PublishResult(
            external_id=final_id,
            external_url=f"https://www.facebook.com/{self._page_id}/videos/{final_id}",
        )

    # ------------------------------------------------------------- internals --
    def _post(self, data: dict[str, Any], files: dict[str, Any] | None = None) -> httpx.Response:
        return self._client.post(
            f"/{self._page_id}/videos",
            data=data,
            files=files,
            params={"access_token": self._access_token},
        )

    def _post_graph(
        self, data: dict[str, Any], files: dict[str, Any] | None, phase: str
    ) -> dict[str, Any]:
        """POST one resumable phase; a dead token (code 190) gets one refresh+retry."""
        response = self._post(data, files)
        if response.status_code >= 400:
            message, code = graph_error(response)
            if code == TOKEN_EXPIRED_CODE and self._refresh_page_token():
                response = self._post(data, files)
        return self._graph_body(response, phase)

    def _start_session(self, file_size: int) -> tuple[str, str]:
        body = self._post_graph(
            {"upload_phase": "start", "file_size": str(file_size)}, None, "start"
        )
        session_id = str(body.get("upload_session_id") or "")
        video_id = str(body.get("video_id") or "")
        if not session_id:
            raise PublishError("facebook resumable start returned no upload_session_id")
        return video_id, session_id

    def _transfer_chunks(self, path: str, total: int, session_id: str) -> None:
        """Send the file in chunks; the API's response dictates the next offset."""
        start = 0
        attempt = 0
        with open(path, "rb") as fh:  # noqa: SIM115 - chunks are streamed from the handle
            while start < total:
                fh.seek(start)  # a retry must re-read the same chunk
                chunk = fh.read(self._chunk_size)
                if not chunk:
                    break
                try:
                    response = self._post(
                        {
                            "upload_phase": "transfer",
                            "upload_session_id": session_id,
                            "start_offset": str(start),
                        },
                        files={"video_file_chunk": ("chunk", chunk, "application/octet-stream")},
                    )
                    failure = ""
                except httpx.TransportError as exc:
                    response = None
                    failure = f"network error: {exc}"
                if response is not None:
                    if response.status_code >= 400:
                        message, code = graph_error(response)
                        if code == TOKEN_EXPIRED_CODE and self._refresh_page_token():
                            continue  # token rotated - retry the same chunk
                        if not is_retriable(response.status_code):
                            raise PublishError(
                                f"facebook chunk upload failed "
                                f"(HTTP {response.status_code}) {message}"
                            )
                        failure = f"HTTP {response.status_code}: {message}"
                    else:
                        try:
                            body = response.json()
                        except ValueError as exc:
                            raise PublishError(
                                "facebook chunk upload returned a non-JSON body"
                            ) from exc
                        start = int(body.get("start_offset") or (start + len(chunk)))
                        attempt = 0
                        continue
                attempt += 1
                if attempt > self._max_retries:
                    raise PublishError(
                        f"facebook chunk upload failed after {self._max_retries} retries: {failure}"
                    )
                wait = retry_wait_seconds(attempt - 1)
                log.debug("facebook chunk retry %d/%d in %.1fs", attempt, self._max_retries, wait)
                self._sleep(wait)

    def _finish_session(
        self, session_id: str, title: str, description: str, fallback_video_id: str
    ) -> str:
        body = self._post_graph(
            {
                "upload_phase": "finish",
                "upload_session_id": session_id,
                "title": title[:255],
                "description": description[:5000],
            },
            None,
            "finish",
        )
        video_id = str(body.get("video_id") or fallback_video_id)
        if not video_id:
            raise PublishError("facebook upload returned no video id")
        return video_id

    @staticmethod
    def _graph_body(response: httpx.Response, phase: str) -> dict[str, Any]:
        if response.status_code >= 400:
            message, _ = graph_error(response)
            raise PublishError(
                f"facebook {phase} failed (HTTP {response.status_code}) {message}".strip()
            )
        try:
            body = response.json()
        except ValueError as exc:
            raise PublishError(f"facebook {phase} returned a non-JSON body") from exc
        if not isinstance(body, dict):
            raise PublishError(f"facebook {phase} returned an unexpected body")
        return body

    # ------------------------------------------------- token auto-refresh -----
    def _refresh_page_token(self) -> bool:
        """Rotate a dead page token, MetaTokenManager-style.

        Needs the long-lived user token + app credentials in the connection
        secret; without them the caller sees the original 190 error and the
        connection simply needs a manual reconnect (current behaviour).
        """
        if not (self._user_token and self._app_id and self._app_secret):
            return False
        try:
            refreshed = self._client.post(
                "/oauth/access_token",
                data={
                    "grant_type": "fb_exchange_token",
                    "fb_exchange_token": self._user_token,
                    "client_id": self._app_id,
                    "client_secret": self._app_secret,
                },
            )
            if refreshed.status_code >= 400:
                message, _ = graph_error(refreshed)
                log.warning("facebook user-token refresh failed: %s", message)
                return False
            user_token = str(refreshed.json().get("access_token") or "")
            if not user_token:
                return False
            pages = self._client.get(
                "/me/accounts", params={"access_token": user_token}
            )
            if pages.status_code >= 400:
                message, _ = graph_error(pages)
                log.warning("facebook page-token fetch failed: %s", message)
                return False
            page_token = ""
            for page in pages.json().get("data") or []:
                if str(page.get("id") or "") == self._page_id:
                    page_token = str(page.get("access_token") or "")
                    break
            if not page_token:
                log.warning("facebook page %s not found on refreshed user token", self._page_id)
                return False
            self._access_token = page_token
            self._user_token = user_token
            if self._secret_saver is not None:
                self._secret_saver(
                    json.dumps(
                        {
                            "access_token": page_token,
                            "user_token": user_token,
                            "app_id": self._app_id,
                            "app_secret": self._app_secret,
                        }
                    )
                )
                log.info("facebook token refreshed and persisted for page %s", self._page_id)
            return True
        except (httpx.HTTPError, ValueError) as exc:
            log.warning("facebook token refresh errored: %s", exc)
            return False

    def verify_token(self) -> bool:
        """Cheap GET /{page_id} - True when the current token can read the page."""
        response = self._client.get(
            f"/{self._page_id}", params={"access_token": self._access_token, "fields": "id"}
        )
        return response.status_code < 400
