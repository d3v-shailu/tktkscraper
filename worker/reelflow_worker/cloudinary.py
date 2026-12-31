"""Cloudinary storage for thumbnails, brand visuals and rendered clips.

Uses Cloudinary's signed upload API over plain httpx (no SDK dependency) so the
worker image stays small and a 4 GB phone never has to touch the original
media. Every feature degrades gracefully: with the three CLOUDINARY_* settings
missing, `build_cloudinary()` returns None and callers keep source URLs or fall
back to Supabase Storage.
"""

from __future__ import annotations

import contextlib
import hashlib
import logging
import time
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx

from .errors import ReelflowError

log = logging.getLogger(__name__)


class CloudinaryError(ReelflowError):
    """A Cloudinary upload/destroy request failed."""


_IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
_IMAGE_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".avif": "image/avif",
}
_VIDEO_TYPES = {
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".webm": "video/webm",
}

# Cloudinary transformation tokens, e.g. w_400, f_auto, q_auto:eco, c_fill.
_TRANSFORM_KEYS = frozenset(
    {
        "w", "h", "c", "f", "q", "dpr", "g", "e", "l", "t", "b", "ar", "r", "bo",
        "co", "a", "o", "x", "y", "z", "u", "pg", "dn", "fl", "cs", "ac", "af",
        "br", "du", "eo", "dl", "so", "sp", "vs", "vc", "ki", "p", "vd",
    }
)


@dataclass(frozen=True)
class CloudinaryAsset:
    url: str
    public_id: str
    resource_type: str = "image"


def _is_transform_segment(segment: str) -> bool:
    if not segment or "," not in segment and "_" not in segment:
        return False
    for part in segment.split(","):
        key, sep, _value = part.partition("_")
        if not sep or key not in _TRANSFORM_KEYS:
            return False
    return True


def transform_image_url(
    url: str,
    *,
    width: int | None = None,
    height: int | None = None,
    crop: str = "fill",
    quality: str = "auto",
) -> str:
    """Insert a delivery transformation into a Cloudinary upload URL.

    Non-Cloudinary URLs (Apify covers, Supabase Storage, arbitrary links) are
    returned unchanged so callers can pass any URL safely. Idempotent: a URL
    that already carries a transformation is left alone.
    """
    if not url or "/image/upload/" not in url:
        return url
    prefix, _, rest = url.partition("/image/upload/")
    path, qmark, query = rest.partition("?")
    first, slash, tail = path.partition("/")
    if slash and _is_transform_segment(first):
        return url
    parts = ["f_auto", f"q_{quality}"]
    if width:
        parts.append(f"w_{int(width)}")
    if height:
        parts.append(f"h_{int(height)}")
        parts.append(f"c_{crop}")
    elif width:
        parts.append("c_limit")
    if len(parts) <= 2:
        return url
    transform = ",".join(parts)
    if slash and first.startswith("v") and first[1:].isdigit():
        # keep the version segment after the transformation
        new_path = f"{transform}/{first}/{tail}"
    else:
        new_path = f"{transform}/{path}"
    return f"{prefix}/image/upload/{new_path}{qmark}{query}"


def _signature(params: dict[str, str], api_secret: str) -> str:
    joined = "&".join(f"{key}={params[key]}" for key in sorted(params) if params[key] != "")
    return hashlib.sha1((joined + api_secret).encode("utf-8")).hexdigest()  # noqa: S324


class CloudinaryClient:
    """Minimal signed Cloudinary uploader (image + video resources)."""

    def __init__(
        self,
        cloud_name: str,
        api_key: str,
        api_secret: str,
        *,
        folder: str = "veltrix",
        timeout: float = 300.0,
        transport: httpx.BaseTransport | None = None,
        now: Callable[[], float] = time.time,
    ) -> None:
        self._cloud = cloud_name.strip()
        self._api_key = api_key.strip()
        self._api_secret = api_secret.strip()
        self._folder = folder.strip().strip("/") or "veltrix"
        self._now = now
        self._client = httpx.Client(
            base_url=f"https://api.cloudinary.com/v1_1/{self._cloud}",
            timeout=timeout,
            transport=transport,
        )

    def close(self) -> None:
        self._client.close()

    def _upload(
        self,
        *,
        resource_type: str,
        file_path: str | Path | None = None,
        data: bytes | None = None,
        filename: str | None = None,
        content_type: str | None = None,
        folder: str | None = None,
        public_id: str | None = None,
    ) -> CloudinaryAsset:
        timestamp = str(int(self._now()))
        fields: dict[str, str] = {
            "timestamp": timestamp,
            "folder": f"{self._folder}/{folder.strip('/')}" if folder else self._folder,
        }
        if public_id:
            fields["public_id"] = public_id
        fields["signature"] = _signature(fields, self._api_secret)
        fields["api_key"] = self._api_key

        def _send(file_obj: Any) -> httpx.Response:
            try:
                return self._client.post(
                    f"/{resource_type}/upload",
                    data=fields,
                    files={"file": (filename, file_obj, content_type)},
                )
            except httpx.TransportError as exc:
                raise CloudinaryError(
                    f"cannot reach Cloudinary: {type(exc).__name__}"
                ) from exc

        if data is not None:
            response = _send(data)
        else:
            path = Path(str(file_path))
            if not path.exists() or path.stat().st_size == 0:
                raise CloudinaryError(f"cannot upload missing or empty file {path.name}")
            # Pass the open handle so httpx streams a large video instead of
            # reading the whole file into memory.
            with path.open("rb") as handle:
                response = _send(handle)

        if response.status_code >= 400:
            detail = ""
            with contextlib.suppress(ValueError):
                body = response.json()
                detail = str(body.get("error", {}).get("message", ""))
            raise CloudinaryError(
                f"Cloudinary {resource_type} upload failed (HTTP {response.status_code}) "
                f"{detail}".strip()
            )
        try:
            body = response.json()
            url = body["secure_url"]
            pid = body["public_id"]
        except (ValueError, KeyError, TypeError) as exc:
            raise CloudinaryError("Cloudinary returned an unexpected response") from exc
        return CloudinaryAsset(url=str(url), public_id=str(pid), resource_type=resource_type)

    def upload_image(
        self,
        path: str | Path | None = None,
        *,
        data: bytes | None = None,
        filename: str | None = None,
        content_type: str | None = None,
        folder: str | None = None,
        public_id: str | None = None,
    ) -> CloudinaryAsset:
        if data is not None:
            name = filename or "image.jpg"
            ctype = content_type or _IMAGE_TYPES.get(Path(name).suffix.lower(), "image/jpeg")
        else:
            file = Path(str(path))
            name = filename or file.name
            ctype = content_type or _IMAGE_TYPES.get(file.suffix.lower(), "image/jpeg")
        return self._upload(
            resource_type="image",
            file_path=path,
            data=data,
            filename=name,
            content_type=ctype,
            folder=folder,
            public_id=public_id,
        )

    def upload_video(
        self,
        path: str | Path,
        *,
        folder: str | None = None,
        public_id: str | None = None,
    ) -> CloudinaryAsset:
        file = Path(path)
        ctype = _VIDEO_TYPES.get(file.suffix.lower(), "video/mp4")
        return self._upload(
            resource_type="video",
            file_path=file,
            filename=file.name,
            content_type=ctype,
            folder=folder,
            public_id=public_id,
        )

    def destroy(self, public_id: str, *, resource_type: str = "image") -> None:
        timestamp = str(int(self._now()))
        fields = {"public_id": public_id, "timestamp": timestamp}
        fields["signature"] = _signature(fields, self._api_secret)
        fields["api_key"] = self._api_key
        try:
            response = self._client.post(f"/{resource_type}/destroy", data=fields)
        except httpx.TransportError as exc:
            raise CloudinaryError(f"cannot reach Cloudinary: {type(exc).__name__}") from exc
        if response.status_code >= 400:
            raise CloudinaryError(f"Cloudinary destroy failed (HTTP {response.status_code})")


def rehost_image(
    cloud: CloudinaryClient,
    url: str,
    *,
    folder: str,
    max_bytes: int = 12 * 1024 * 1024,
    timeout: float = 30.0,
    get: Callable[..., httpx.Response] = httpx.get,
) -> str | None:
    """Copy a remote cover/avatar into Cloudinary; returns the new URL or None.

    Best effort: a dead or huge source image must never fail a scrape. Images
    already on Cloudinary (any res.cloudinary.com URL) are returned untouched.
    """
    target = str(url or "").strip()
    if not target:
        return None
    if "res.cloudinary.com/" in target:
        return target
    if not target.startswith(("http://", "https://")):
        return None
    try:
        response = get(target, timeout=timeout, follow_redirects=True)
    except httpx.HTTPError as exc:
        log.info("could not fetch image for rehost: %s", type(exc).__name__)
        return None
    if response.status_code >= 400:
        log.info("image rehost fetch failed (HTTP %s)", response.status_code)
        return None
    data = response.content
    if not data or len(data) > max_bytes:
        return None
    ctype = (response.headers.get("content-type") or "").split(";", 1)[0].strip().lower()
    if not ctype.startswith("image/"):
        return None
    suffix = next((s for s, t in _IMAGE_TYPES.items() if t == ctype), ".jpg")
    try:
        asset = cloud.upload_image(
            data=data,
            filename=f"cover{suffix}",
            content_type=ctype,
            folder=folder,
        )
    except CloudinaryError as exc:
        log.warning("cloudinary rehost failed: %s", exc)
        return None
    return asset.url


def build_cloudinary(settings: Any) -> CloudinaryClient | None:
    """Construct a client from worker Settings, or None when not configured."""
    cloud = (getattr(settings, "cloudinary_cloud_name", None) or "").strip()
    key = getattr(settings, "cloudinary_api_key", None)
    secret = getattr(settings, "cloudinary_api_secret", None)
    key_value = key.get_secret_value().strip() if key is not None else ""
    secret_value = secret.get_secret_value().strip() if secret is not None else ""
    if not (cloud and key_value and secret_value):
        return None
    return CloudinaryClient(
        cloud,
        key_value,
        secret_value,
        folder=getattr(settings, "cloudinary_folder", "veltrix") or "veltrix",
        timeout=float(getattr(settings, "cloudinary_timeout_seconds", 300.0) or 300.0),
    )
