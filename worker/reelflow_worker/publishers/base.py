"""Publisher interface shared by YouTube, Instagram and Facebook."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol

import httpx

from ..models import DownloadedVideo


@dataclass(frozen=True)
class PublishResult:
    external_id: str
    external_url: str


class Publisher(Protocol):
    platform: str

    def publish(self, video: DownloadedVideo, *, title: str, description: str) -> PublishResult: ...


# Retry behaviour mirrored from the uploadAutomation reference scripts:
# retriable = transient HTTP 5xx or a dropped connection, and the wait grows
# exponentially with jitter (random.uniform(0, 2**attempt)) so concurrent
# uploads do not hammer the API in lock-step.
RETRIABLE_STATUS_CODES = frozenset({500, 502, 503, 504})


def retry_wait_seconds(attempt: int, *, base: float = 2.0) -> float:
    """Exponential backoff with jitter for retry `attempt` (0-based)."""
    import random

    return random.uniform(0, base ** (attempt + 1))


def is_retriable(status_code: int) -> bool:
    return status_code in RETRIABLE_STATUS_CODES


def graph_error(response: httpx.Response) -> tuple[str, int]:
    """Extract (message, code) from a Facebook Graph API error body."""
    try:
        err = response.json().get("error", {})
    except ValueError:
        return ((response.text or "no response body")[:300], 0)
    if not isinstance(err, dict):
        return (str(err)[:300], 0)
    message = str(err.get("message") or "Unknown error")[:300]
    try:
        code = int(err.get("code") or 0)
    except (TypeError, ValueError):
        code = 0
    return (message, code)


def parse_secret_json(secret: str, *, platform: str, fields: tuple[str, ...]) -> dict[str, Any]:
    """Connection secrets for OAuth platforms are stored as a JSON object."""
    import json

    try:
        parsed = json.loads(secret)
    except ValueError as exc:
        raise ValueError(f"{platform} connection secret must be a JSON object") from exc
    if not isinstance(parsed, dict):
        raise ValueError(f"{platform} connection secret must be a JSON object")
    missing = [f for f in fields if not parsed.get(f)]
    if missing:
        raise ValueError(f"{platform} connection secret is missing: {', '.join(missing)}")
    return parsed
