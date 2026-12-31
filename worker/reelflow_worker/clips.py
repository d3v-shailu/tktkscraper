"""Clip Studio: turn one long source video into short 9:16 highlights.

Everything heavy runs on the worker (never on the phone):

  1. claim a queued `clip_jobs` row (one long video URL),
  2. download the source and extract a small mono audio track,
  3. transcribe with word timestamps when the STT backend supports it,
  4. ask the brand's AI for the best self-contained moments (with an offline
     transcript heuristic as fallback when no AI key / transcript exists),
  5. cut + reframe each moment to 720x1280 (9:16) and burn word-by-word
     captions with ffmpeg/libass,
  6. grab a cover frame, upload the clip + cover to Cloudinary (or Supabase
     Storage when Cloudinary is not configured) and store `clips` rows.

The function boundaries are injectable (`runner`, `downloader`, factories) so
tests never touch ffmpeg, the network or the disk.
"""

from __future__ import annotations

import logging
import math
import shutil
import subprocess
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import Any
from uuid import UUID, uuid4

from .ai import AIError
from .cloudinary import CloudinaryClient, build_cloudinary, rehost_image
from .config import Settings
from .downloads import download_direct, download_video, is_direct_media
from .errors import DownloadError, ReelflowError, TranscribeError
from .models import ClipSuggestion, DownloadedVideo
from .repositories.connections import ConnectionRepository
from .repositories.logs import ActivityLog
from .repositories.profiles import get_brand_config
from .storage import SupabaseStorage
from .supabase_rest import SupabaseRest, eq
from .transcribe import Transcript, TranscriptWord

log = logging.getLogger(__name__)

Runner = Callable[..., subprocess.CompletedProcess[bytes]]

_OUTPUT_W = 720
_OUTPUT_H = 1280
_MIN_CLIP_SECONDS = 6.0
_MAX_CLIP_SECONDS = 90.0
_STALE_JOB_MINUTES = 45
_CAPTION_STYLES = ("bold", "clean", "minimal", "karaoke", "box", "comic")
_CLIP_MODES = ("quick", "standard", "deep")
_AUDIO_CLEAN_FILTER = "highpass=f=80,afftdn=nf=-25,loudnorm=I=-16:TP=-1.5:LRA=11"

_HOOK_WORDS = (
    "secret", "never", "always", "best", "worst", "mistake", "mistakes", "how",
    "why", "what", "stop", "don't", "dont", "biggest", "fastest", "truth",
    "nobody", "everyone", "actually", "finally", "here's", "heres", "tip",
    "tips", "hack", "trick", "warning", "shocking", "insane", "free",
)


class ClipError(ReelflowError):
    """Clip rendering failed in an expected, reportable way."""


# ------------------------------------------------------------- pure helpers --
def format_clock(seconds: float) -> str:
    total = max(0, int(round(seconds)))
    minutes, secs = divmod(total, 60)
    return f"{minutes:02d}:{secs:02d}"


def mode_profile(mode: str, *, default_target: int = 35) -> tuple[int, int, bool]:
    """ClipKaro-style effort modes -> (target_seconds, transcript_chars, clean_audio).

    * quick: shorter clips, a smaller transcript read, no audio cleanup.
    * standard: the default length and normal transcript window, light cleanup.
    * deep: longer reads for long podcasts/interviews, longer clips, full cleanup.

    Rendering always stays on the worker, so the phone cost is identical in
    every mode.
    """
    clean = mode if mode in _CLIP_MODES else "standard"
    if clean == "quick":
        return (25, 9000, False)
    if clean == "deep":
        return (50, 24000, True)
    return (max(10, int(default_target)), 12000, True)


def _ass_time(seconds: float) -> str:
    cs = max(0, int(round(seconds * 100)))
    hours, rem = divmod(cs, 360000)
    minutes, rem = divmod(rem, 6000)
    secs, centis = divmod(rem, 100)
    return f"{hours}:{minutes:02d}:{secs:02d}.{centis:02d}"


def _ass_escape(text: str) -> str:
    cleaned = text.replace("\r", " ").replace("\n", " ").replace("{", "(").replace("}", ")")
    return " ".join(cleaned.split()).strip()


def format_transcript_for_ai(transcript: Transcript, *, max_chars: int = 12000) -> str:
    """Compact timestamped transcript for the highlight-selection prompt."""
    lines: list[str] = []
    if transcript.segments:
        for segment in transcript.segments:
            text = segment.text.strip()
            if not text:
                continue
            lines.append(
                f"[{format_clock(segment.start)} - {format_clock(segment.end)}] {text}"
            )
    elif transcript.words:
        chunk: list[TranscriptWord] = []
        for word in transcript.words:
            chunk.append(word)
            if len(chunk) >= 10:
                lines.append(
                    f"[{format_clock(chunk[0].start)} - {format_clock(chunk[-1].end)}] "
                    + " ".join(w.word for w in chunk)
                )
                chunk = []
        if chunk:
            lines.append(
                f"[{format_clock(chunk[0].start)} - {format_clock(chunk[-1].end)}] "
                + " ".join(w.word for w in chunk)
            )
    else:
        lines.append(transcript.text.strip())
    return "\n".join(lines)[:max_chars]


def _transcript_tokens(transcript: Transcript | None) -> list[TranscriptWord]:
    """Flatten a transcript into timed word tokens (segments become one token)."""
    if transcript is None:
        return []
    if transcript.words:
        return list(transcript.words)
    tokens: list[TranscriptWord] = []
    for segment in transcript.segments:
        text = segment.text.strip()
        if not text:
            continue
        pieces = text.split()
        span = max(0.05, segment.end - segment.start)
        step = span / max(1, len(pieces))
        for index, word in enumerate(pieces):
            tokens.append(
                TranscriptWord(
                    start=segment.start + index * step,
                    end=segment.start + (index + 1) * step,
                    word=word,
                )
            )
    return tokens


def even_clips(
    duration: float,
    *,
    max_clips: int = 3,
    target_seconds: int = 35,
    source_title: str = "",
) -> list[ClipSuggestion]:
    """Fallback highlight plan used when there is no transcript or AI output."""
    total = max(1.0, float(duration))
    count = max(1, min(max(1, max_clips), int(total // max(10, target_seconds)) or 1))
    if total <= target_seconds * 1.2:
        count = 1
    clip_len = min(float(target_seconds), total) if count == 1 else min(
        float(target_seconds), total / count
    )
    clip_len = max(min(total, _MIN_CLIP_SECONDS), clip_len)
    title_seed = source_title.strip()[:70]
    clips: list[ClipSuggestion] = []
    for index in range(count):
        start = 0.0 if count == 1 else (total - clip_len) * (index / (count - 1))
        end = min(total, start + clip_len)
        if end - start < 5.0:
            continue
        label = f"{title_seed} — clip {index + 1}" if title_seed else f"Highlight {index + 1}"
        description = (
            f"{title_seed}. Clip {index + 1}." if title_seed else f"Clip {index + 1}."
        )[:2000]
        clips.append(
            ClipSuggestion(
                start=round(start, 2),
                end=round(end, 2),
                title=label[:95],
                description=description,
                hook=f"Highlight {index + 1}",
                score=max(30, 55 - index * 5),
            )
        )
    return clips


def heuristic_clips(
    transcript: Transcript | None,
    *,
    duration: float,
    max_clips: int = 3,
    target_seconds: int = 35,
    source_title: str = "",
) -> list[ClipSuggestion]:
    """Offline highlight picker over a timed transcript (no AI call needed)."""
    total = max(1.0, float(duration))
    target = max(10.0, min(float(target_seconds), 60.0))
    tokens = _transcript_tokens(transcript)
    if len(tokens) < 8:
        return even_clips(
            total, max_clips=max_clips, target_seconds=target_seconds, source_title=source_title
        )

    step = max(1, len(tokens) // 32)
    candidates: list[ClipSuggestion] = []
    for index in range(0, len(tokens), step):
        start = max(0.0, tokens[index].start)
        if start >= total - 5.0:
            break
        cursor = index
        while cursor + 1 < len(tokens) and tokens[cursor].end < start + target * 0.8:
            cursor += 1
        end = min(total, max(tokens[cursor].end, start + min(target, 15.0)))
        if end - start > target * 1.35:
            end = start + target
        if end - start < _MIN_CLIP_SECONDS:
            continue
        window = tokens[index : cursor + 1]
        text = " ".join(t.word for t in window).strip()
        lowered = text.lower()
        score = 55.0
        score += min(15.0, len(window) / 8.0)
        first = window[0].word.strip().lower() if window else ""
        starters = ("how", "why", "what", "secret", "stop", "never")
        if any(first.startswith(h) or h in first for h in starters):
            score += 7.0
        if any(hook in lowered for hook in _HOOK_WORDS):
            score += 8.0
        if "?" in text:
            score += 4.0
        if start <= total * 0.2:
            score += 5.0
        if 20.0 <= end - start <= 50.0:
            score += 5.0
        words = text.split()
        title = " ".join(words[:10])[:95].capitalize() or "Highlight"
        hook = " ".join(words[:6])[:300]
        description = (" ".join(words[:24])[:170] + " #shorts #reels #clips").strip()
        candidates.append(
            ClipSuggestion(
                start=round(start, 2),
                end=round(end, 2),
                title=title,
                description=description[:2000],
                hook=hook,
                score=int(max(0, min(100, round(score)))),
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
    if not chosen:
        return even_clips(
            total, max_clips=max_clips, target_seconds=target_seconds, source_title=source_title
        )
    return chosen


def _caption_chunks(
    tokens: list[TranscriptWord], *, style: str, duration: float
) -> list[list[TranscriptWord]]:
    if style in ("bold", "karaoke"):
        max_words, max_chars = 3, 26
    elif style == "comic":
        max_words, max_chars = 3, 22
    elif style == "box":
        max_words, max_chars = 4, 28
    elif style == "clean":
        max_words, max_chars = 5, 34
    else:
        max_words, max_chars = 6, 42
    chunks: list[list[TranscriptWord]] = []
    current: list[TranscriptWord] = []
    length = 0
    for token in tokens:
        word_len = len(token.word) + 1
        if current and (len(current) >= max_words or length + word_len > max_chars):
            chunks.append(current)
            current = []
            length = 0
        current.append(token)
        length += word_len
    if current:
        chunks.append(current)
    return chunks


def build_ass_captions(
    transcript: Transcript | None,
    *,
    clip_start: float,
    clip_end: float,
    style: str = "bold",
    width: int = _OUTPUT_W,
    height: int = _OUTPUT_H,
    show_title: bool = False,
    title: str = "",
) -> str:
    """Build an ASS subtitle file with clip-relative timing; '' when nothing to show.

    Captions stay in the lower-middle safe area (clear of platform buttons) and
    `show_title` adds a short hook title at the top for the first ~2.8 seconds.
    """
    duration = max(0.0, clip_end - clip_start)
    if duration <= 0.1:
        return ""
    style = style if style in _CAPTION_STYLES else "bold"
    title_text = _ass_escape(title)[:44] if show_title else ""

    events: list[str] = []
    if title_text:
        title_end = min(duration, 2.8)
        events.append(
            "Dialogue: 1,0:00:00.00,"
            + _ass_time(title_end)
            + ",Title,,0,0,0,,"
            + "{\\fad(200,250)\\fscx92\\fscy92\\t(0,180,\\fscx100\\fscy100)}"
            + title_text
        )

    tokens: list[TranscriptWord] = []
    source_tokens = _transcript_tokens(transcript) if transcript is not None else []
    for token in source_tokens:
        if token.end <= clip_start or token.start >= clip_end:
            continue
        start = max(0.0, token.start - clip_start)
        end = min(duration, max(token.end - clip_start, start + 0.12))
        word = _ass_escape(token.word)
        if not word:
            continue
        tokens.append(TranscriptWord(start=start, end=end, word=word))
    if not tokens and not title_text:
        return ""

    chunks = _caption_chunks(tokens, style=style, duration=duration)
    for index, chunk in enumerate(chunks):
        start = max(0.0, chunk[0].start)
        next_start = chunks[index + 1][0].start if index + 1 < len(chunks) else duration
        end = min(duration, max(chunk[-1].end + 0.25, start + 0.6))
        cap = min(duration, next_start + 0.15) if next_start > start else duration
        end = min(max(end, start + 0.25), cap)
        if end <= start:
            end = min(duration, start + 0.3)
        line = " ".join(t.word for t in chunk).strip()
        if not line:
            continue
        if style == "karaoke":
            parts: list[str] = []
            for word_index, token in enumerate(chunk):
                piece_end = chunk[word_index + 1].start if word_index + 1 < len(chunk) else end
                piece = max(0.05, piece_end - token.start)
                centis = max(4, int(round(piece * 100)))
                parts.append(f"{{\\k{centis}}}{token.word} ")
            text = "{\\fad(60,60)}" + "".join(parts).strip()
        elif style == "bold":
            text = (
                "{\\fad(80,80)\\fscx108\\fscy108\\t(0,120,\\fscx100\\fscy100)}"
                + line
            )
        elif style == "box":
            text = "{\\fad(70,70)}" + line
        elif style == "comic":
            text = (
                "{\\fad(40,40)\\fscx112\\fscy112\\t(0,110,\\fscx100\\fscy100)}"
                + line.upper()
            )
        elif style == "clean":
            text = "{\\fad(90,90)}" + line
        else:
            text = "{\\fad(120,120)}" + line.lower()
        events.append(f"Dialogue: 0,{_ass_time(start)},{_ass_time(end)},Caption,,0,0,0,,{text}")

    if not events:
        return ""

    # ASS colours are &HAABBGGRR: white, gold (#F59E0B), yellow (#FFE500), dark outline.
    if style == "box":
        size, outline, shadow, bold_flag, margin_v = 50, 10, 0, -1, 300
        border_style, primary, outline_colour = 3, "&H00FFFFFF", "&H99000000"
    elif style == "comic":
        size, outline, shadow, bold_flag, margin_v = 66, 6, 0, -1, 310
        border_style, primary, outline_colour = 1, "&H0000E5FF", "&H00101010"
    elif style in ("bold", "karaoke"):
        size, outline, shadow, bold_flag, margin_v = 62, 5, 0, -1, 330
        border_style, primary, outline_colour = 1, "&H00FFFFFF", "&H00101010"
    elif style == "clean":
        size, outline, shadow, bold_flag, margin_v = 52, 3, 1, -1, 300
        border_style, primary, outline_colour = 1, "&H00FFFFFF", "&H00101010"
    else:
        size, outline, shadow, bold_flag, margin_v = 44, 2, 0, 0, 230
        border_style, primary, outline_colour = 1, "&H00FFFFFF", "&H00101010"
    styles = [
        f"Style: Caption,DejaVu Sans,{size},{primary},&H000B9EF5,{outline_colour},&H80000000,"
        f"{bold_flag},0,0,0,100,100,0,0,{border_style},{outline},{shadow},2,50,50,{margin_v},1"
    ]
    if title_text:
        styles.append(
            "Style: Title,DejaVu Sans,42,&H000B9EF5,&H000B9EF5,&H00101010,&H80000000,"
            "-1,0,0,0,100,100,0,0,1,4,1,8,40,40,150,1"
        )
    header = "\n".join(
        [
            "[Script Info]",
            "ScriptType: v4.00+",
            f"PlayResX: {width}",
            f"PlayResY: {height}",
            "WrapStyle: 2",
            "ScaledBorderAndShadow: yes",
            "",
            "[V4+ Styles]",
            "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, "
            "BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, "
            "BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
            *styles,
            "",
            "[Events]",
            "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
            *events,
            "",
        ]
    )
    return header


# --------------------------------------------------------------- ffmpeg glue --
def _default_runner(cmd: list[str], *, timeout: int) -> subprocess.CompletedProcess[bytes]:
    return subprocess.run(cmd, capture_output=True, timeout=timeout)  # noqa: S603


def _run_ffmpeg(runner: Runner, cmd: list[str], *, timeout: int, what: str) -> bytes:
    try:
        result = runner(cmd, timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        raise ClipError(f"{what} timed out after {timeout}s") from exc
    except OSError as exc:
        raise ClipError(f"could not run ffmpeg: {exc}") from exc
    if result.returncode != 0:
        stderr = result.stderr.decode("utf-8", "replace")[-400:] if result.stderr else ""
        raise ClipError(f"{what} failed (exit {result.returncode}) {stderr}".strip())
    return result.stdout or b""


def probe_duration(
    input_path: str | Path, *, runner: Runner, timeout: int = 60
) -> float:
    output = _run_ffmpeg(
        runner,
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=nw=1:nk=1",
            str(input_path),
        ],
        timeout=timeout,
        what="ffprobe",
    )
    try:
        value = float(output.decode("utf-8", "replace").strip().splitlines()[0])
    except (ValueError, IndexError) as exc:
        raise ClipError("could not read the video duration") from exc
    if not math.isfinite(value) or value <= 0:
        raise ClipError("the source video has no readable duration")
    return value


def audio_extract_command(
    input_path: str | Path, audio_path: str | Path, *, max_seconds: float
) -> list[str]:
    return [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(input_path),
        "-t",
        f"{max(1.0, max_seconds):.2f}",
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-c:a",
        "aac",
        "-b:a",
        "48k",
        str(audio_path),
    ]


def _ffmpeg_filter_path(path: str | Path) -> str:
    # Inside filter graphs Windows drive colons and single quotes need escaping;
    # forward slashes work on every platform.
    text = Path(path).as_posix()
    return text.replace(":", r"\:").replace("'", r"\'")


def clip_render_command(
    input_path: str | Path,
    output_path: str | Path,
    *,
    start: float,
    duration: float,
    ass_path: str | Path | None = None,
    width: int = _OUTPUT_W,
    height: int = _OUTPUT_H,
    crf: int = 26,
    preset: str = "veryfast",
    clean_audio: bool = False,
) -> list[str]:
    filters = [
        f"scale={width}:{height}:force_original_aspect_ratio=increase",
        f"crop={width}:{height}",
        "fps=30",
    ]
    if ass_path is not None:
        filters.append(f"subtitles=filename='{_ffmpeg_filter_path(ass_path)}'")
    return [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-ss",
        f"{max(0.0, start):.2f}",
        "-i",
        str(input_path),
        "-t",
        f"{max(0.2, duration):.2f}",
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-vf",
        ",".join(filters),
        "-c:v",
        "libx264",
        "-preset",
        preset,
        "-crf",
        str(crf),
        "-maxrate",
        "2500k",
        "-bufsize",
        "4000k",
        "-pix_fmt",
        "yuv420p",
        *(["-af", _AUDIO_CLEAN_FILTER] if clean_audio else []),
        "-c:a",
        "aac",
        "-b:a",
        "96k",
        "-movflags",
        "+faststart",
        str(output_path),
    ]


def thumbnail_command(
    input_path: str | Path, output_path: str | Path, *, at_seconds: float = 0.4
) -> list[str]:
    return [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-ss",
        f"{max(0.0, at_seconds):.2f}",
        "-i",
        str(input_path),
        "-frames:v",
        "1",
        "-vf",
        "scale=360:-2",
        "-q:v",
        "4",
        str(output_path),
    ]


# --------------------------------------------------------------- uploads -----
class ClipUploader:
    """Uploads rendered clips/covers to Cloudinary with a Storage fallback."""

    def __init__(self, cloud: CloudinaryClient | None, storage: SupabaseStorage | None) -> None:
        self._cloud = cloud
        self._storage = storage

    @property
    def backend(self) -> str:
        if self._cloud is not None:
            return "cloudinary"
        if self._storage is not None:
            return "storage"
        return "none"

    def upload_video(self, path: str | Path, *, name: str, folder: str) -> str:
        if self._cloud is not None:
            return self._cloud.upload_video(path, folder=folder).url
        if self._storage is not None:
            return self._storage.upload_file(path, f"{folder}/{name}")
        raise ClipError("no media storage configured (set CLOUDINARY_* or STORAGE_BUCKET)")

    def upload_image(self, path: str | Path, *, name: str, folder: str) -> str:
        if self._cloud is not None:
            return self._cloud.upload_image(path, folder=folder).url
        if self._storage is not None:
            return self._storage.upload_file(path, f"{folder}/{name}")
        raise ClipError("no media storage configured (set CLOUDINARY_* or STORAGE_BUCKET)")


def _default_uploader(
    settings: Settings, cloud: CloudinaryClient | None
) -> ClipUploader:
    storage: SupabaseStorage | None = None
    if cloud is None:
        storage = SupabaseStorage(
            settings.supabase_url,
            settings.supabase_service_role_key.get_secret_value(),
            bucket=settings.storage_bucket,
        )
    return ClipUploader(cloud, storage)


# ------------------------------------------------------------- cycle pieces --
def _as_float(value: object, default: float = 0.0) -> float:
    try:
        return float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return default


def _as_bool(value: object) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().lower() in ("1", "true", "yes", "on")
    return bool(value)


def reset_stale_clip_jobs(db: SupabaseRest, *, older_than_minutes: int = _STALE_JOB_MINUTES) -> int:
    """Return processing jobs abandoned by a crashed worker back to the queue."""
    horizon = (datetime.now(UTC) - timedelta(minutes=older_than_minutes)).isoformat()
    rows = db.update(
        "clip_jobs",
        {"status": "queued", "claimed_at": None, "error": "requeued after worker restart"},
        filters={"status": eq("processing"), "claimed_at": "lt." + horizon},
    )
    return len(rows)


def claim_next_clip_job(db: SupabaseRest) -> dict[str, Any] | None:
    rows = db.select(
        "clip_jobs",
        columns="*",
        filters={"status": eq("queued")},
        order="created_at.asc",
        limit=1,
    )
    if not rows:
        return None
    job_id = str(rows[0]["id"])
    updated = db.update(
        "clip_jobs",
        {
            "status": "processing",
            "claimed_at": datetime.now(UTC).isoformat(),
            "error": None,
        },
        filters={"id": eq(job_id), "status": eq("queued")},
    )
    if not updated:
        return None
    return updated[0]


def rehost_missing_thumbnails(
    db: SupabaseRest,
    cloud: CloudinaryClient,
    settings: Settings,
) -> int:
    """Copy a bounded batch of non-Cloudinary video covers into Cloudinary."""
    batch = int(settings.thumbnail_rehost_batch)
    if batch <= 0:
        return 0
    try:
        rows = db.select(
            "videos",
            columns="id,user_id,thumbnail_url",
            filters={"thumbnail_url": "not.like.*res.cloudinary.com*"},
            order="created_at.desc",
            limit=batch * 2,
        )
    except ReelflowError as exc:
        log.warning("could not list covers to rehost: %s", exc)
        return 0
    done = 0
    for row in rows:
        if done >= batch:
            break
        source = str(row.get("thumbnail_url") or "").strip()
        if not source or "res.cloudinary.com/" in source:
            continue
        new_url = rehost_image(
            cloud, source, folder=f"{row.get('user_id') or 'covers'}/covers"
        )
        if not new_url or new_url == source:
            continue
        try:
            db.update(
                "videos",
                {"thumbnail_url": new_url[:1000]},
                filters={"id": eq(str(row["id"]))},
            )
            done += 1
        except ReelflowError as exc:
            log.warning("could not store rehosted cover for %s: %s", row.get("id"), exc)
    return done


def _transcribe_job_audio(
    settings: Settings,
    db: SupabaseRest,
    job: dict[str, Any],
    *,
    transcriber_factory: Callable[..., Any] | None,
    logs: ActivityLog,
) -> Any:
    account_id = UUID(str(job["account_id"]))
    user_id = UUID(str(job["user_id"]))
    brand_config = get_brand_config(db, account_id, settings)
    if transcriber_factory is not None:
        try:
            return transcriber_factory(settings, db, job, logs, brand_config)
        except TranscribeError:
            return None
    try:
        from .scheduler import build_transcriber

        connections = ConnectionRepository(db, settings.build_cipher())
        account = SimpleNamespace(id=account_id, user_id=user_id)
        return build_transcriber(settings, connections, account, logs, brand_config)
    except ReelflowError as exc:
        log.info("clip transcription unavailable: %s", exc)
        return None


def _build_job_provider(
    settings: Settings,
    db: SupabaseRest,
    job: dict[str, Any],
    *,
    provider_factory: Callable[..., Any] | None,
) -> Any:
    account_id = UUID(str(job["account_id"]))
    user_id = UUID(str(job["user_id"]))
    brand_config = get_brand_config(db, account_id, settings)
    connections = ConnectionRepository(db, settings.build_cipher())
    kind = brand_config.ai_provider
    key = connections.first_secret(user_id, kind, account_id=account_id)
    if key is None:
        return None
    model = brand_config.ai_primary_model or (
        settings.default_openrouter_model
        if kind == "openrouter"
        else settings.default_nvidia_model
    )
    if provider_factory is not None:
        return provider_factory(kind, key.reveal(), model, settings)
    from .scheduler import _default_provider_factory

    return _default_provider_factory(kind, key.reveal(), model, settings)


def _transcribe_audio(transcriber: Any, audio_path: str) -> Transcript | None:
    if transcriber is None:
        return None
    try:
        if hasattr(transcriber, "transcribe_detailed"):
            result = transcriber.transcribe_detailed(audio_path)
            if isinstance(result, Transcript):
                return result
        text = transcriber.transcribe(audio_path)
    except TranscribeError as exc:
        log.info("clip transcription failed: %s", exc)
        return None
    except Exception as exc:  # noqa: BLE001 - STT backends raise varied errors
        log.info("clip transcription failed: %s", exc)
        return None
    if not isinstance(text, str) or not text.strip():
        return None
    return Transcript(text=text.strip())


def process_clip_job(
    settings: Settings,
    db: SupabaseRest,
    job: dict[str, Any],
    *,
    cloud: CloudinaryClient | None,
    uploader: ClipUploader,
    runner: Runner = _default_runner,
    transcriber_factory: Callable[..., Any] | None = None,
    provider_factory: Callable[..., Any] | None = None,
    downloader: Callable[[str, str], DownloadedVideo] | None = None,
    logs: ActivityLog | None = None,
) -> list[dict[str, Any]]:
    """Render every highlight for one claimed job; returns the inserted clips."""
    logs = logs or ActivityLog(db)
    user_id = str(job["user_id"])
    account_id = str(job["account_id"])
    job_id = str(job["id"])
    source_url = str(job.get("source_url") or "").strip()
    source_title = str(job.get("source_title") or "").strip()[:300]
    caption_style = str(job.get("caption_style") or "bold")
    if caption_style not in _CAPTION_STYLES:
        caption_style = "bold"
    mode = str(job.get("mode") or "standard")
    if mode not in _CLIP_MODES:
        mode = "standard"
    hook_title = _as_bool(job.get("hook_title"))
    target_seconds, transcript_chars, clean_audio = mode_profile(
        mode, default_target=settings.clip_target_seconds
    )
    wanted = max(1, min(int(_as_float(job.get("clip_count"), 3)), settings.clip_max_count))

    if shutil.which("ffmpeg") is None or shutil.which("ffprobe") is None:
        raise ClipError(
            "ffmpeg is not installed on this worker - redeploy the worker image "
            "(it includes ffmpeg) to render clips"
        )

    work = Path(settings.download_dir) / f"clip-{job_id}"
    work.mkdir(parents=True, exist_ok=True)
    provider: Any = None
    try:
        fetch: Callable[[str, str], DownloadedVideo] = downloader or (
            lambda url, vid: (
                download_direct(url, dest_dir=work, video_id=vid)
                if is_direct_media(url)
                else download_video(url, dest_dir=work, video_id=vid)
            )
        )
        try:
            source = fetch(source_url, "source")
        except DownloadError as exc:
            raise ClipError(f"could not download the source video: {exc}") from exc
        if not Path(source.path).exists():
            raise ClipError("source download produced no file")

        duration = probe_duration(source.path, runner=runner)
        usable = min(duration, float(settings.clip_max_source_seconds))

        # Audio + transcript (both best effort: no STT still yields even clips).
        transcript: Transcript | None = None
        audio_path = work / "audio.m4a"
        try:
            _run_ffmpeg(
                runner,
                audio_extract_command(source.path, audio_path, max_seconds=usable),
                timeout=max(120, int(usable)),
                what="audio extraction",
            )
            if audio_path.exists() and audio_path.stat().st_size > 0:
                transcriber = _transcribe_job_audio(
                    settings, db, job, transcriber_factory=transcriber_factory, logs=logs
                )
                try:
                    transcript = _transcribe_audio(transcriber, str(audio_path))
                finally:
                    close = getattr(transcriber, "close", None)
                    if callable(close):
                        close()
        except ClipError as exc:
            log.info("clip audio extraction skipped: %s", exc)

        suggestions: list[ClipSuggestion] = []
        if transcript is not None and transcript.text.strip():
            provider = _build_job_provider(
                settings, db, job, provider_factory=provider_factory
            )
            if provider is not None:
                try:
                    suggestions = provider.generate_clips(
                        format_transcript_for_ai(transcript, max_chars=transcript_chars),
                        caption=source_title,
                        duration_seconds=usable,
                        max_clips=wanted,
                        target_seconds=target_seconds,
                    )
                except AIError as exc:
                    log.info("AI clip selection failed, using heuristic: %s", exc)
                    suggestions = []
        if not suggestions:
            suggestions = heuristic_clips(
                transcript,
                duration=usable,
                max_clips=wanted,
                target_seconds=target_seconds,
                source_title=source_title,
            )
        # Never render more than the configured cap.
        suggestions = suggestions[: settings.clip_max_count]
        if not suggestions:
            raise ClipError("no highlight could be selected from this video")

        folder = f"{user_id}/clips"
        inserted: list[dict[str, Any]] = []
        for index, suggestion in enumerate(suggestions):
            clip_start = max(0.0, min(suggestion.start, max(0.0, usable - 1.0)))
            clip_end = min(usable, max(suggestion.end, clip_start + 1.0))
            duration_clip = clip_end - clip_start
            if duration_clip < 1.0:
                continue
            clip_key = uuid4().hex[:16]
            ass_path = work / f"captions-{index}.ass"
            ass_content = build_ass_captions(
                transcript,
                clip_start=clip_start,
                clip_end=clip_end,
                style=caption_style,
                show_title=hook_title,
                title=(suggestion.hook or suggestion.title or "").strip(),
            )
            subtitle_path: Path | None = None
            if ass_content:
                ass_path.write_text(ass_content, encoding="utf-8")
                subtitle_path = ass_path
            clip_path = work / f"clip-{index}.mp4"
            _run_ffmpeg(
                runner,
                clip_render_command(
                    source.path,
                    clip_path,
                    start=clip_start,
                    duration=duration_clip,
                    ass_path=subtitle_path,
                    crf=settings.clip_crf,
                    clean_audio=clean_audio,
                ),
                timeout=max(180, int(duration_clip * 6) + 60),
                what="clip render",
            )
            if not clip_path.exists() or clip_path.stat().st_size == 0:
                continue
            thumb_path = work / f"thumb-{index}.jpg"
            _run_ffmpeg(
                runner,
                thumbnail_command(clip_path, thumb_path),
                timeout=60,
                what="clip thumbnail",
            )
            clip_url = uploader.upload_video(clip_path, name=f"{clip_key}.mp4", folder=folder)
            thumb_url = (
                uploader.upload_image(thumb_path, name=f"{clip_key}.jpg", folder=folder)
                if thumb_path.exists()
                else ""
            )
            row = {
                "user_id": user_id,
                "account_id": account_id,
                "job_id": job_id,
                "title": suggestion.title[:300],
                "description": suggestion.description[:2000],
                "hook": suggestion.hook[:300],
                "start_seconds": round(clip_start, 2),
                "end_seconds": round(clip_end, 2),
                "duration_seconds": round(duration_clip, 2),
                "score": max(0, min(100, int(suggestion.score))),
                "clip_url": clip_url,
                "thumbnail_url": thumb_url,
                "caption_style": caption_style,
            }
            saved = db.insert("clips", row, upsert_on="job_id,start_seconds")
            inserted.append(saved[0] if saved else row)
        if not inserted:
            raise ClipError("no clip file could be rendered")
        db.update(
            "clip_jobs",
            {"status": "ready", "error": None},
            filters={"id": eq(job_id)},
        )
        logs.write(
            UUID(user_id),
            "info",
            "system",
            (
                f"Clip Studio: {len(inserted)} clip(s) rendered from "
                f"{source_title or source_url}"
            )[:2000],
            account_id=UUID(account_id),
            context={"job_id": job_id, "clips": len(inserted), "storage": uploader.backend},
        )
        return inserted
    finally:
        if provider is not None:
            close = getattr(provider, "close", None)
            if callable(close):
                close()
        shutil.rmtree(work, ignore_errors=True)


def fail_clip_job(db: SupabaseRest, job: dict[str, Any], error: str) -> None:
    logs = ActivityLog(db)
    try:
        db.update(
            "clip_jobs",
            {"status": "failed", "error": error[:1000]},
            filters={"id": eq(str(job["id"]))},
        )
    except ReelflowError as exc:
        log.warning("could not mark clip job failed: %s", exc)
    logs.write(
        UUID(str(job["user_id"])),
        "error",
        "system",
        f"Clip Studio job failed: {error}"[:2000],
        account_id=UUID(str(job["account_id"])),
        context={"job_id": str(job["id"])},
    )


def clips_cycle(
    settings: Settings,
    db: SupabaseRest,
    *,
    cloud: CloudinaryClient | None = None,
    uploader_factory: Callable[[Settings, CloudinaryClient | None], ClipUploader] | None = None,
    runner: Runner = _default_runner,
    transcriber_factory: Callable[..., Any] | None = None,
    provider_factory: Callable[..., Any] | None = None,
    downloader: Callable[[str, str], DownloadedVideo] | None = None,
) -> dict[str, int]:
    """One Clip Studio pass: rehost a few covers, then render at most one job."""
    totals = {"jobs": 0, "clips": 0, "failed": 0, "rehosted": 0}
    own_cloud = cloud is None
    client = cloud if cloud is not None else build_cloudinary(settings)
    try:
        try:
            reset_stale_clip_jobs(db)
        except ReelflowError as exc:
            log.warning("could not requeue stale clip jobs: %s", exc)

        if client is not None and settings.thumbnail_rehost_batch > 0:
            totals["rehosted"] = rehost_missing_thumbnails(db, client, settings)

        job = claim_next_clip_job(db)
        if job is None:
            return totals
        totals["jobs"] = 1
        logs = ActivityLog(db)
        make_uploader = uploader_factory or _default_uploader
        try:
            uploader = make_uploader(settings, client)
            inserted = process_clip_job(
                settings,
                db,
                job,
                cloud=client,
                uploader=uploader,
                runner=runner,
                transcriber_factory=transcriber_factory,
                provider_factory=provider_factory,
                downloader=downloader,
                logs=logs,
            )
            totals["clips"] = len(inserted)
        except Exception as exc:  # noqa: BLE001 - one bad job must not kill the scheduler
            totals["failed"] = 1
            message = str(exc) if isinstance(exc, ReelflowError) else f"{type(exc).__name__}: {exc}"
            log.warning("clip job %s failed: %s", job.get("id"), message)
            fail_clip_job(db, job, message)
        return totals
    finally:
        if own_cloud and client is not None:
            client.close()
