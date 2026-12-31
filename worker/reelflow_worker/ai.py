"""AI title/description generation.

OpenRouter and NVIDIA both expose an OpenAI-compatible `POST /chat/completions`,
so one client class serves both; they differ only in base URL, key and default
model. The per-user choice lives in `user_settings.ai_provider`; the API key in
`connections` (kind='openrouter' or 'nvidia', account-wide).

The model is asked for strict JSON; parsing is defensive (code fences, stray
prose) and falls back to using the raw text as the description.
"""

from __future__ import annotations

import json
import logging
import re
import time
from collections.abc import Callable
from typing import Any, Protocol

import httpx

from .errors import ReelflowError
from .models import ClipSuggestion, GeneratedMeta

log = logging.getLogger(__name__)

_CLIP_SYSTEM_PROMPT = (
    "You are a short-form video editor turning one long video into 9:16 clips for "
    "TikTok, Reels, Shorts and Facebook. You get a transcript with timestamps and the "
    "total duration. Pick the most engaging, self-contained moments (a strong hook, a "
    "complete thought, a payoff). Reply with ONLY a JSON object of the form "
    '{"clips": [{"start": 12.5, "end": 47.0, "title": "...", "description": "...", '
    '"hook": "...", "score": 87}]} . '
    "Rules: start/end in seconds inside the video, each clip 15-60 seconds, no "
    "overlapping clips, start and end on natural sentence boundaries; title <= 80 "
    "characters; description 1-2 short sentences ending with 2-4 relevant hashtags; "
    "hook is the first 3-8 spoken words; score 0-100 reflects retention potential; "
    "keep the transcript's language."
)

_SYSTEM_PROMPT = (
    "You rewrite TikTok videos for cross-posting to YouTube, Instagram and Facebook. "
    "You get the original caption and, when available, a transcript of the spoken "
    "audio - base the rewrite on what the video is actually about, and let the "
    "transcript win over the caption when they disagree. "
    "Reply with ONLY a JSON object of the form "
    '{"title": "...", "description": "..."} . '
    "Rules: title <= 95 characters, ends with 1-3 relevant hashtags, no clickbait "
    "lies; description 1-3 short sentences ending with 2-4 relevant hashtags; keep "
    "the original language of the caption."
)

_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.MULTILINE)
_THINK = re.compile(r"<think>.*?</think>", re.DOTALL)


def _content_text(message: dict[str, Any]) -> str:
    """Best-effort text extraction from a chat-completion message.

    Plain strings pass through; content-parts arrays (some models and routers
    return [{"type": "text", "text": "..."}]) are joined. Anything else -
    including reasoning models that return null after burning the whole token
    budget on thinking - comes back empty so the caller raises a clear error."""
    content = message.get("content")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(
            part["text"] for part in content
            if isinstance(part, dict) and isinstance(part.get("text"), str)
        )
    return ""


class AIError(ReelflowError):
    """The AI provider failed or returned unusable output."""


class DescriptionProvider(Protocol):
    name: str

    def generate(
        self, caption: str, *, theme: str | None, transcript: str | None = None
    ) -> GeneratedMeta: ...


def _extract_json(text: str) -> dict[str, Any] | None:
    cleaned = _FENCE.sub("", text.strip()).strip()
    try:
        parsed = json.loads(cleaned)
    except ValueError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if not match:
            return None
        try:
            parsed = json.loads(match.group(0))
        except ValueError:
            return None
    if not isinstance(parsed, dict):
        return None
    title = parsed.get("title")
    description = parsed.get("description")
    if not isinstance(title, str) or not isinstance(description, str):
        return None
    return {"title": title.strip(), "description": description.strip()}


def parse_model_output(text: str) -> GeneratedMeta:
    """Turn the model's reply into title/description, with a plain-text fallback."""
    parsed = _extract_json(text)
    if parsed and parsed["title"] and parsed["description"]:
        return GeneratedMeta(title=parsed["title"], description=parsed["description"])
    # Fallback: first line becomes the title, the rest the description.
    lines = [line.strip() for line in text.strip().splitlines() if line.strip()]
    if not lines:
        raise AIError("model returned an empty response")
    title = lines[0][:95]
    description = " ".join(lines[1:]) if len(lines) > 1 else lines[0]
    return GeneratedMeta(title=title, description=description[:2000])


def normalise_model_id(kind: str, model: str | None) -> str | None:
    """Translate a model id into the provider's own namespace.

    OpenRouter ids carry a vendor prefix and a pricing suffix
    (``nvidia/nemotron-3.5-lightning:free``); NVIDIA NIM rejects both with a
    bare HTTP 404 "model not found", which is what the dashboard used to show.
    Stripping the suffix for ``kind == "nvidia"`` turns that 404 into a working
    request whenever the model actually exists on NIM, and leaves OpenRouter and
    NVIDIA-only ids untouched.
    """
    if not model:
        return None
    cleaned = model.strip()
    if not cleaned:
        return None
    if kind == "nvidia":
        if ":" in cleaned:  # OpenRouter price/variant suffix, never valid on NIM
            cleaned = cleaned.split(":", 1)[0]
        # NIM publishes ids without the OpenRouter vendor prefix for its own models
        if cleaned.lower().startswith("nvidia/"):
            stripped = cleaned.split("/", 1)[1]
            if stripped:
                cleaned = stripped
    return cleaned or None


class OpenAICompatibleProvider:
    """Works with OpenRouter (https://openrouter.ai/api/v1) and NVIDIA
    (https://integrate.api.nvidia.com/v1) alike."""

    def __init__(
        self,
        name: str,
        base_url: str,
        api_key: str,
        model: str,
        *,
        timeout: float = 60.0,
        transport: httpx.BaseTransport | None = None,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self.name = name
        self._model = model
        self._sleep = sleep
        self._client = httpx.Client(
            base_url=base_url.rstrip("/"),
            timeout=timeout,
            transport=transport,
            headers={"Authorization": f"Bearer {api_key}"},
        )

    def close(self) -> None:
        self._client.close()

    def _complete(self, system: str, user: str, *, max_tokens: int, temperature: float) -> str:
        payload = {
            "model": self._model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
        try:
            response = self._client.post("/chat/completions", json=payload)
        except httpx.TransportError as exc:
            raise AIError(f"{self.name}: cannot reach the API: {type(exc).__name__}") from exc
        if response.status_code >= 400:
            detail = ""
            try:
                body = response.json()
                detail = str(body.get("error", {}).get("message") or body.get("detail") or "")
            except ValueError:
                pass
            message = f"{self.name}: HTTP {response.status_code} {detail}".strip()
            if response.status_code == 404:
                message += (
                    " — the model id does not exist on this provider."
                    " NVIDIA NIM uses ids like 'meta/llama-3.1-8b-instruct';"
                    " OpenRouter ids such as 'vendor/model:free'"
                    " only work with provider=openrouter."
                )
            raise AIError(message)
        try:
            message = response.json()["choices"][0]["message"]
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise AIError(f"{self.name}: unexpected response shape") from exc
        content = _content_text(message)
        if not content.strip():
            if isinstance(message.get("reasoning_content"), str):
                # Reasoning models burn max_tokens on thinking before writing
                # anything - surface that instead of a generic failure.
                raise AIError(
                    f"{self.name}: model spent its whole token budget reasoning "
                    "and returned no text - pick a non-reasoning model"
                )
            raise AIError(f"{self.name}: model returned no text")
        return _THINK.sub("", content)

    def generate(
        self, caption: str, *, theme: str | None, transcript: str | None = None
    ) -> GeneratedMeta:
        user_prompt = "Caption from TikTok:\n"
        user_prompt += f"{caption.strip()[:2000]}\n"
        if transcript:
            user_prompt += f"\nSpoken transcript:\n{transcript.strip()[:4000]}\n"
        if theme:
            user_prompt += f"\nAccount theme: {theme.strip()}\n"
        content = self._complete(_SYSTEM_PROMPT, user_prompt, max_tokens=1200, temperature=0.7)
        return parse_model_output(content)

    def generate_clips(
        self,
        transcript: str,
        *,
        caption: str = "",
        duration_seconds: float,
        max_clips: int = 3,
        target_seconds: int = 35,
    ) -> list[ClipSuggestion]:
        """Pick highlight moments from a timed transcript (Clip Studio)."""
        user_prompt = f"Video duration: {duration_seconds:.1f} seconds.\n"
        if caption.strip():
            user_prompt += f"Source title/caption: {caption.strip()[:500]}\n"
        user_prompt += (
            f"\nTranscript with timestamps (seconds):\n{transcript.strip()[:12000]}\n"
        )
        user_prompt += (
            f"\nReturn at most {max_clips} clips, each about {target_seconds} seconds long."
        )
        content = self._complete(
            _CLIP_SYSTEM_PROMPT, user_prompt, max_tokens=1600, temperature=0.4
        )
        return parse_clip_suggestions(
            content, duration_seconds=duration_seconds, max_clips=max_clips
        )


def parse_clip_suggestions(
    text: str, *, duration_seconds: float, max_clips: int = 3
) -> list[ClipSuggestion]:
    """Parse the model's clip JSON; clamps times and drops overlapping clips."""
    cleaned = _FENCE.sub("", text.strip()).strip()
    parsed: Any = None
    try:
        parsed = json.loads(cleaned)
    except ValueError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if match:
            try:
                parsed = json.loads(match.group(0))
            except ValueError:
                parsed = None
    raw_items: Any = None
    if isinstance(parsed, dict):
        raw_items = parsed.get("clips")
    elif isinstance(parsed, list):
        raw_items = parsed
    if not isinstance(raw_items, list):
        return []

    duration = max(0.0, float(duration_seconds))
    candidates: list[ClipSuggestion] = []
    for item in raw_items:
        if not isinstance(item, dict):
            continue
        raw_start = item.get("start")
        raw_end = item.get("end")
        if raw_start is None or raw_end is None:
            continue
        try:
            start = float(raw_start)
            end = float(raw_end)
        except (TypeError, ValueError):
            continue
        start = max(0.0, min(start, duration))
        end = max(0.0, min(end, duration))
        if end - start < 5.0:
            continue
        if end - start > 90.0:
            end = start + 90.0
        try:
            score = int(round(float(item.get("score", 50))))
        except (TypeError, ValueError):
            score = 50
        title = str(item.get("title") or "").strip()[:95]
        description = str(item.get("description") or "").strip()[:2000]
        hook = str(item.get("hook") or "").strip()[:300]
        if not title:
            title = hook[:95] or "Highlight"
        candidates.append(
            ClipSuggestion(
                start=round(start, 2),
                end=round(min(end, duration), 2),
                title=title,
                description=description,
                hook=hook,
                score=max(0, min(100, score)),
            )
        )

    candidates.sort(key=lambda c: (-c.score, c.start))
    chosen: list[ClipSuggestion] = []
    for candidate in candidates:
        if len(chosen) >= max_clips:
            break
        if any(
            candidate.start < other.end and candidate.end > other.start for other in chosen
        ):
            continue
        chosen.append(candidate)
    chosen.sort(key=lambda c: c.start)
    return chosen
