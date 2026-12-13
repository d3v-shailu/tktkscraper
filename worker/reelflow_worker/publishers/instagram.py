"""Instagram publisher (Reels) via the Instagram Content Publishing API.

Instagram only accepts a **public video URL**, so the video is first uploaded to
Supabase Storage by the caller and handed to this publisher as `public_url`.

Connection secret (encrypted): {"access_token"} - the Instagram Business token.
Connection metadata (non-secret): {"ig_user_id"}.

Flow: POST /{ig-user-id}/media (REELS) -> poll status_code=FINISHED ->
POST /{ig-user-id}/media_publish.
"""

from __future__ import annotations

import time
from collections.abc import Callable
from typing import Any

import httpx

from ..errors import PublishError
from ..models import DownloadedVideo
from .base import PublishResult, parse_secret_json, retry_wait_seconds

GRAPH = "https://graph.facebook.com/v21.0"


class InstagramPublisher:
    platform = "instagram"

    def __init__(
        self,
        access_token: str,
        ig_user_id: str,
        public_url: str,
        *,
        timeout: float = 120.0,
        poll_seconds: float = 10.0,
        max_wait_seconds: float = 600.0,
        transport: httpx.BaseTransport | None = None,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._ig_user_id = ig_user_id
        self._public_url = public_url
        self._poll_seconds = poll_seconds
        self._max_wait_seconds = max_wait_seconds
        self._sleep = sleep
        self._client = httpx.Client(
            base_url=GRAPH,
            timeout=timeout,
            transport=transport,
            params={"access_token": access_token},
        )

    def close(self) -> None:
        self._client.close()

    def publish(self, video: DownloadedVideo, *, title: str, description: str) -> PublishResult:
        caption = f"{title}\n\n{description}".strip()[:2200]
        create = self._post_with_retry(
            f"/{self._ig_user_id}/media",
            data={
                "media_type": "REELS",
                "video_url": self._public_url,
                "caption": caption,
                "share_to_feed": "true",
            },
            what="media create",
        )
        try:
            creation_id = str(create.json().get("id") or "")
        except ValueError as exc:
            raise PublishError("instagram media create returned a non-JSON body") from exc
        if not creation_id:
            raise PublishError("instagram media create returned no id")
        self._wait_until_ready(creation_id)
        publish = self._post_with_retry(
            f"/{self._ig_user_id}/media_publish",
            data={"creation_id": creation_id},
            what="media_publish",
        )
        try:
            media_id = str(publish.json().get("id") or "")
        except ValueError as exc:
            raise PublishError("instagram media_publish returned a non-JSON body") from exc
        if not media_id:
            raise PublishError("instagram media_publish returned no id")
        return PublishResult(
            external_id=media_id, external_url=self._permalink(media_id)
        )

    def _post_with_retry(
        self, path: str, *, data: dict[str, str], what: str, max_retries: int = 2
    ) -> httpx.Response:
        """POST with a couple of retries on transient HTTP 5xx responses."""
        for attempt in range(max_retries + 1):
            response = self._client.post(path, data=data)
            if response.status_code < 500:
                if response.status_code >= 400:
                    raise PublishError(f"instagram {what} failed (HTTP {response.status_code})")
                return response
            if attempt >= max_retries:
                raise PublishError(f"instagram {what} failed (HTTP {response.status_code})")
            self._sleep(retry_wait_seconds(attempt))
        raise PublishError(f"instagram {what} failed")  # pragma: no cover - unreachable

    def _permalink(self, media_id: str) -> str:
        """The real permalink (like the reference script) - the publish response
        id alone does not build a working reel URL."""
        fallback = f"https://www.instagram.com/reel/{media_id}/"
        try:
            response = self._client.get(
                f"/{media_id}", params={"fields": "permalink"}
            )
            if response.status_code < 400:
                permalink = str(response.json().get("permalink") or "")
                if permalink:
                    return permalink if permalink.startswith("http") else (
                        f"https://www.instagram.com{permalink}"
                    )
        except (httpx.HTTPError, ValueError):
            pass
        return fallback

    def _wait_until_ready(self, creation_id: str) -> None:
        deadline = time.monotonic() + self._max_wait_seconds
        while True:
            response = self._client.get(
                f"/{creation_id}", params={"fields": "status_code,status"}
            )
            if response.status_code >= 400:
                raise PublishError(
                    f"instagram status check failed (HTTP {response.status_code})"
                )
            try:
                body = response.json()
            except ValueError as exc:
                raise PublishError("instagram status check returned a non-JSON body") from exc
            status = str(body.get("status_code") or "")
            if status == "FINISHED":
                return
            if status in ("ERROR", "EXPIRED"):
                message = str(body.get("status") or status)
                raise PublishError(f"instagram processing failed: {message}")
            if time.monotonic() > deadline:
                raise PublishError("instagram processing did not finish in time")
            self._sleep(self._poll_seconds)


def build_instagram(
    secret: str, metadata: dict[str, Any], public_url: str, **kwargs: Any
) -> InstagramPublisher:
    parsed = parse_secret_json(secret, platform="instagram", fields=("access_token",))
    ig_user_id = str(metadata.get("ig_user_id") or "")
    if not ig_user_id:
        raise ValueError("instagram connection metadata is missing: ig_user_id")
    return InstagramPublisher(parsed["access_token"], ig_user_id, public_url, **kwargs)
