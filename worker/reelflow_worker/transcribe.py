"""Audio transcription via an OpenAI-compatible /audio/transcriptions endpoint.

Works with Groq (whisper-large-v3) and OpenAI (whisper-1) alike; they differ
only in base URL, key and default model. The key lives in `connections`
(kind='groq', account-wide). Transcription is best-effort: the describe cycle
falls back to caption-only generation when it fails.
"""

from __future__ import annotations

import logging
from pathlib import Path

import httpx

from .errors import TranscribeError

log = logging.getLogger(__name__)


class TranscribeClient:
    """Thin client for `POST /audio/transcriptions` (multipart file upload)."""

    def __init__(
        self,
        *,
        base_url: str,
        api_key: str,
        model: str,
        timeout: float = 120.0,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._model = model
        self._client = httpx.Client(
            base_url=base_url.rstrip("/"),
            timeout=timeout,
            transport=transport,
            headers={"Authorization": f"Bearer {api_key}"},
        )

    def close(self) -> None:
        self._client.close()

    def transcribe(self, audio_path: str | Path) -> str:
        """Send one audio file and return the transcript text."""
        path = Path(audio_path)
        data = path.read_bytes()
        if not data:
            raise TranscribeError(f"{path.name}: audio file is empty")
        try:
            response = self._client.post(
                "/audio/transcriptions",
                files={"file": (path.name, data)},
                data={"model": self._model, "response_format": "json"},
            )
        except httpx.TransportError as exc:
            raise TranscribeError(
                f"cannot reach the transcription API: {type(exc).__name__}"
            ) from exc
        if response.status_code >= 400:
            detail = ""
            try:
                body = response.json()
                detail = str(body.get("error", {}).get("message") or body.get("detail") or "")
            except ValueError:
                pass
            raise TranscribeError(f"HTTP {response.status_code} {detail}".strip())
        try:
            text = response.json()["text"]
        except (ValueError, KeyError, TypeError) as exc:
            raise TranscribeError("unexpected transcription response shape") from exc
        if not isinstance(text, str) or not text.strip():
            raise TranscribeError("transcription produced no text")
        return text.strip()
