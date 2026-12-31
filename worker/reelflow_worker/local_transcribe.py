"""Local speech-to-text with faster-whisper (open source, MIT, runs on CPU).

faster-whisper is a CTranslate2 port of OpenAI's Whisper: ~4x faster at half
the memory. Model weights download once from HuggingFace on first use and are
cached locally; after that transcription is fully offline and free. The import
stays lazy so the rest of the worker runs without faster-whisper installed
(the describe cycle then falls back to caption-only with a clear log line).
"""

from __future__ import annotations

import logging
import threading
from typing import Any

from .errors import TranscribeError

log = logging.getLogger(__name__)

_MODELS: dict[str, Any] = {}
_MODEL_LOCK = threading.Lock()


def _load_model(size: str) -> Any:
    """Load and cache one faster-whisper model per process (thread-safe)."""
    with _MODEL_LOCK:
        model = _MODELS.get(size)
        if model is not None:
            return model
        try:
            from faster_whisper import WhisperModel
        except ImportError as exc:
            raise TranscribeError(
                "faster-whisper is not installed - run `pip install faster-whisper` "
                "(or set TRANSCRIBE_PROVIDER=groq and connect a groq key)"
            ) from exc
        log.info("loading faster-whisper model %r (first use downloads the weights)", size)
        model = WhisperModel(size, device="cpu", compute_type="int8")
        _MODELS[size] = model
        return model


def ensure_local_stt_available(size: str) -> None:
    """Raise TranscribeError before any audio is downloaded when the local
    backend cannot work (dependency missing). Never loads the weights."""
    try:
        import faster_whisper  # noqa: F401
    except ImportError as exc:
        raise TranscribeError(
            "faster-whisper is not installed - run `pip install faster-whisper` "
            "(or set TRANSCRIBE_PROVIDER=groq and connect a groq key)"
        ) from exc


class LocalTranscriber:
    """Open-source local STT. Same one-method interface as TranscribeClient."""

    def __init__(self, model_size: str = "base") -> None:
        self._model_size = model_size

    def transcribe(self, audio_path: str) -> str:
        model = _load_model(self._model_size)
        try:
            segments, _info = model.transcribe(audio_path, vad_filter=True)
            text = " ".join(part.text.strip() for part in segments).strip()
        except Exception as exc:  # faster-whisper raises lazily while iterating
            raise TranscribeError(f"local transcription failed: {exc}") from exc
        if not text:
            raise TranscribeError("local transcription produced no text")
        return text

    def transcribe_detailed(self, audio_path: str) -> Any:
        """Word-timestamped transcript (faster-whisper word_timestamps=True)."""
        from .transcribe import Transcript, TranscriptSegment, TranscriptWord

        model = _load_model(self._model_size)
        try:
            segments_iter, _info = model.transcribe(
                audio_path, vad_filter=True, word_timestamps=True
            )
            segments: list[TranscriptSegment] = []
            words: list[TranscriptWord] = []
            for part in segments_iter:
                part_words: list[TranscriptWord] = []
                for raw in getattr(part, "words", None) or []:
                    word = str(getattr(raw, "word", "") or "").strip()
                    start = float(getattr(raw, "start", 0.0) or 0.0)
                    end = float(getattr(raw, "end", start) or start)
                    if not word:
                        continue
                    item = TranscriptWord(start=max(0.0, start), end=max(start, end), word=word)
                    part_words.append(item)
                    words.append(item)
                segments.append(
                    TranscriptSegment(
                        start=max(0.0, float(getattr(part, "start", 0.0) or 0.0)),
                        end=max(0.0, float(getattr(part, "end", 0.0) or 0.0)),
                        text=str(getattr(part, "text", "") or "").strip(),
                        words=tuple(part_words),
                    )
                )
        except Exception as exc:  # faster-whisper raises lazily while iterating
            raise TranscribeError(f"local transcription failed: {exc}") from exc
        text = " ".join(seg.text for seg in segments).strip()
        if not text:
            raise TranscribeError("local transcription produced no text")
        return Transcript(text=text, segments=tuple(segments), words=tuple(words))
