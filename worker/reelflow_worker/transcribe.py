"""Audio transcription via an OpenAI-compatible /audio/transcriptions endpoint.

Works with Groq (whisper-large-v3) and OpenAI (whisper-1) alike; they differ
only in base URL, key and default model. The key lives in `connections`
(kind='groq', account-wide). Transcription is best-effort: the describe cycle
falls back to caption-only generation when it fails.

`transcribe_detailed` additionally returns timed segments/words
(`verbose_json` + `timestamp_granularities[]=word`), which the Clip Studio
pipeline uses to place word-by-word captions on rendered highlights.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from pathlib import Path

import httpx

from .errors import TranscribeError

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class TranscriptWord:
    start: float
    end: float
    word: str


@dataclass(frozen=True)
class TranscriptSegment:
    start: float
    end: float
    text: str
    words: tuple[TranscriptWord, ...] = ()


@dataclass(frozen=True)
class Transcript:
    """Timed transcript; `words` may be empty when the API only sent segments."""

    text: str
    segments: tuple[TranscriptSegment, ...] = ()
    words: tuple[TranscriptWord, ...] = field(default_factory=tuple)

    def has_timing(self) -> bool:
        return bool(self.segments or self.words)


def _as_float(value: object) -> float | None:
    try:
        return float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None


def parse_verbose_transcript(body: object) -> Transcript:
    """Parse an OpenAI/Groq `verbose_json` body defensively into a Transcript."""
    if not isinstance(body, dict):
        raise TranscribeError("unexpected transcription response shape")
    text = str(body.get("text") or "").strip()
    segments: list[TranscriptSegment] = []
    words: list[TranscriptWord] = []

    def _words_from(raw: object) -> list[TranscriptWord]:
        out: list[TranscriptWord] = []
        if not isinstance(raw, list):
            return out
        for item in raw:
            if not isinstance(item, dict):
                continue
            start = _as_float(item.get("start"))
            end = _as_float(item.get("end"))
            word = str(item.get("word") or item.get("text") or "").strip()
            if start is None or end is None or not word:
                continue
            out.append(TranscriptWord(start=max(0.0, start), end=max(start, end), word=word))
        return out

    top_words = _words_from(body.get("words"))
    raw_segments = body.get("segments")
    if isinstance(raw_segments, list):
        for seg in raw_segments:
            if not isinstance(seg, dict):
                continue
            start = _as_float(seg.get("start"))
            end = _as_float(seg.get("end"))
            seg_text = str(seg.get("text") or "").strip()
            if start is None or end is None:
                continue
            seg_words = tuple(_words_from(seg.get("words")))
            segments.append(
                TranscriptSegment(
                    start=max(0.0, start),
                    end=max(start, end),
                    text=seg_text,
                    words=seg_words,
                )
            )
    if top_words:
        words = top_words
    else:
        for seg in segments:
            words.extend(seg.words)
    if not text:
        text = " ".join(s.text for s in segments if s.text).strip()
    return Transcript(text=text, segments=tuple(segments), words=tuple(words))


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

    def _post(self, audio_path: str | Path, *, data: dict[str, str]) -> dict[str, object]:
        path = Path(audio_path)
        payload = path.read_bytes()
        if not payload:
            raise TranscribeError(f"{path.name}: audio file is empty")
        try:
            response = self._client.post(
                "/audio/transcriptions",
                files={"file": (path.name, payload)},
                data=data,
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
            body = response.json()
        except ValueError as exc:
            raise TranscribeError("unexpected transcription response shape") from exc
        if not isinstance(body, dict):
            raise TranscribeError("unexpected transcription response shape")
        return body

    def transcribe(self, audio_path: str | Path) -> str:
        """Send one audio file and return the transcript text."""
        body = self._post(
            audio_path, data={"model": self._model, "response_format": "json"}
        )
        text = body.get("text")
        if not isinstance(text, str) or not text.strip():
            raise TranscribeError("transcription produced no text")
        return text.strip()

    def transcribe_detailed(self, audio_path: str | Path) -> Transcript:
        """Word/segment-timestamped transcript for captioned clips.

        Falls back to parsing plain JSON when the provider ignores verbose_json.
        """
        body = self._post(
            audio_path,
            data={
                "model": self._model,
                "response_format": "verbose_json",
                "timestamp_granularities[]": "word",
            },
        )
        result = parse_verbose_transcript(body)
        if not result.text.strip():
            raise TranscribeError("transcription produced no text")
        return result
