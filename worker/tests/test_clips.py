"""Tests for the server-side Clip Studio pipeline (ffmpeg is faked)."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from types import SimpleNamespace

import pytest
from reelflow_worker import clips as clips_mod
from reelflow_worker.ai import parse_clip_suggestions
from reelflow_worker.clips import (
    ClipError,
    ClipUploader,
    build_ass_captions,
    clip_render_command,
    clips_cycle,
    even_clips,
    format_clock,
    format_transcript_for_ai,
    heuristic_clips,
    mode_profile,
    probe_duration,
    process_clip_job,
)
from reelflow_worker.transcribe import (
    Transcript,
    TranscriptSegment,
    TranscriptWord,
    parse_verbose_transcript,
)

from tests.helpers import FakeDb

USER = "a0000000-0000-0000-0000-00000000000a"
ACCOUNT = "a1000000-0000-0000-0000-000000000001"
JOB = "b0000000-0000-0000-0000-000000000001"


def _transcript() -> Transcript:
    """20 words spread over ~130 seconds so several disjoint windows exist."""
    words: list[TranscriptWord] = []
    segments: list[TranscriptSegment] = []
    script = [
        "Here is the secret nobody tells you",
        "Stop wasting time and do this instead",
        "This tip will save you hours every week",
        "Try it today and thank yourself later",
    ]
    cursor = 2.0
    for line in script:
        parts = line.split()
        seg_words: list[TranscriptWord] = []
        seg_start = cursor
        for word in parts:
            item = TranscriptWord(start=cursor, end=cursor + 0.35, word=word)
            seg_words.append(item)
            words.append(item)
            cursor += 7.0
        segments.append(
            TranscriptSegment(
                start=seg_start, end=seg_words[-1].end, text=line, words=tuple(seg_words)
            )
        )
    return Transcript(
        text=" ".join(script), segments=tuple(segments), words=tuple(words)
    )


# ----------------------------------------------------------------- helpers ---
def test_format_clock() -> None:
    assert format_clock(0) == "00:00"
    assert format_clock(65.4) == "01:05"
    assert format_clock(-5) == "00:00"


def test_even_clips_cover_source_without_overlap() -> None:
    picks = even_clips(120, max_clips=3, target_seconds=35, source_title="Long talk")
    assert 1 <= len(picks) <= 3
    for clip in picks:
        assert clip.end > clip.start
        assert clip.end <= 120
        assert "Long talk" in clip.title
    for a, b in zip(picks, picks[1:], strict=False):
        assert a.end <= b.start + 1e-6


def test_even_clips_short_video_yields_single_clip() -> None:
    picks = even_clips(20, max_clips=5, target_seconds=35)
    assert len(picks) == 1
    assert picks[0].start == 0.0
    assert picks[0].end == pytest.approx(20.0)


def test_heuristic_clips_finds_non_overlapping_highlights() -> None:
    transcript = _transcript()
    picks = heuristic_clips(
        transcript, duration=60, max_clips=3, target_seconds=15, source_title="Edit tip"
    )
    assert 1 <= len(picks) <= 3
    for clip in picks:
        assert 0 <= clip.score <= 100
        assert clip.end - clip.start >= 6
        assert clip.title
    for a, b in zip(picks, picks[1:], strict=False):
        assert a.end <= b.start + 0.01


def test_heuristic_clips_without_transcript_falls_back_to_even() -> None:
    picks = heuristic_clips(None, duration=90, max_clips=2, target_seconds=30)
    assert len(picks) >= 1


def test_format_transcript_for_ai_uses_segment_clock() -> None:
    text = format_transcript_for_ai(_transcript())
    assert "[00:02 - " in text
    assert "Stop wasting time" in text


def test_parse_verbose_transcript_reads_words() -> None:
    body = {
        "text": "hello world",
        "words": [
            {"word": "hello", "start": 0.1, "end": 0.4},
            {"word": "world", "start": 0.5, "end": 0.9},
            {"word": "", "start": 1, "end": 2},
        ],
    }
    parsed = parse_verbose_transcript(body)
    assert parsed.text == "hello world"
    assert [w.word for w in parsed.words] == ["hello", "world"]
    assert parsed.has_timing()


def test_parse_verbose_transcript_reads_segment_words() -> None:
    body = {
        "text": "",
        "segments": [
            {
                "start": 0,
                "end": 2,
                "text": "one two",
                "words": [
                    {"word": "one", "start": 0, "end": 1},
                    {"word": "two", "start": 1, "end": 2},
                ],
            }
        ],
    }
    parsed = parse_verbose_transcript(body)
    assert parsed.text == "one two"
    assert [w.word for w in parsed.words] == ["one", "two"]


def test_parse_clip_suggestions_clamps_and_drops_overlap() -> None:
    raw = (
        '{"clips": ['
        '{"start": 5, "end": 20, "title": "A", "score": 80},'
        '{"start": 10, "end": 30, "title": "Overlap", "score": 95},'
        '{"start": 25, "end": 200, "title": "Too long?", "score": 120},'
        '{"start": 40, "end": 41, "title": "Tiny", "score": 50},'
        '{"start": "x", "end": 4}'
        "]}"
    )
    picked = parse_clip_suggestions(raw, duration_seconds=60, max_clips=3)
    assert [p.title for p in picked] == ["A", "Too long?"]
    assert picked[1].end <= 60
    assert picked[1].end - picked[1].start <= 90.0
    assert picked[1].score == 100


def test_parse_clip_suggestions_handles_fenced_json() -> None:
    raw = '```json\n{"clips": [{"start": 0, "end": 12, "hook": "Big hook"}]}\n```'
    picked = parse_clip_suggestions(raw, duration_seconds=30)
    assert len(picked) == 1
    assert picked[0].title == "Big hook"


def test_parse_clip_suggestions_garbage_returns_empty() -> None:
    assert parse_clip_suggestions("not json at all", duration_seconds=10) == []


# --------------------------------------------------------------- captions ---
def test_build_ass_captions_is_clip_relative_and_escaped() -> None:
    transcript = Transcript(
        text="",
        words=(
            TranscriptWord(start=10.0, end=10.3, word="Hello{"),
            TranscriptWord(start=10.4, end=10.9, word="world"),
        ),
    )
    ass = build_ass_captions(transcript, clip_start=10.0, clip_end=20.0, style="bold")
    assert "[Script Info]" in ass
    assert "PlayResX: 720" in ass
    assert "PlayResY: 1280" in ass
    dialogue = [line for line in ass.splitlines() if line.startswith("Dialogue:")]
    assert len(dialogue) == 1
    assert "Hello( world" in dialogue[0]
    assert ",0:00:00.00," in dialogue[0]


def test_build_ass_captions_karaoke_has_word_timings() -> None:
    transcript = _transcript()
    ass = build_ass_captions(
        transcript, clip_start=1.0, clip_end=10.0, style="karaoke"
    )
    assert "\\k" in ass
    assert "\\fad" in ass


def test_build_ass_captions_empty_without_overlap() -> None:
    assert build_ass_captions(_transcript(), clip_start=500, clip_end=530) == ""
    assert build_ass_captions(None, clip_start=0, clip_end=10) == ""


def test_build_ass_captions_box_and_comic_looks() -> None:
    box = build_ass_captions(_transcript(), clip_start=1.0, clip_end=10.0, style="box")
    assert "Style: Caption,DejaVu Sans,50" in box
    assert ",3,10,0," in box
    comic = build_ass_captions(_transcript(), clip_start=1.0, clip_end=10.0, style="comic")
    assert "Style: Caption,DejaVu Sans,66" in comic
    assert "&H0000E5FF" in comic
    upper = [line for line in comic.splitlines() if line.startswith("Dialogue:")]
    assert upper and any("HERE IS" in line for line in upper)


def test_build_ass_captions_hook_title_layer() -> None:
    ass = build_ass_captions(
        _transcript(),
        clip_start=1.0,
        clip_end=10.0,
        style="bold",
        show_title=True,
        title="The big secret",
    )
    assert "Style: Title," in ass
    title_lines = [line for line in ass.splitlines() if line.startswith("Dialogue: 1,")]
    assert len(title_lines) == 1
    assert "The big secret" in title_lines[0]
    assert ",0:00:00.00," in title_lines[0]
    # Without the switch only spoken captions are written.
    plain = build_ass_captions(
        _transcript(), clip_start=1.0, clip_end=10.0, style="bold", title="The big secret"
    )
    assert "Style: Title," not in plain
    assert "Dialogue: 1," not in plain


def test_build_ass_captions_title_only_when_no_speech() -> None:
    ass = build_ass_captions(
        None, clip_start=0, clip_end=10, show_title=True, title="Quiet action"
    )
    assert ass
    assert "Quiet action" in ass
    assert build_ass_captions(None, clip_start=0, clip_end=10, show_title=False) == ""


def test_mode_profile_tunes_target_transcript_and_audio() -> None:
    assert mode_profile("quick") == (25, 9000, False)
    assert mode_profile("standard", default_target=35) == (35, 12000, True)
    assert mode_profile("deep") == (50, 24000, True)
    assert mode_profile("unknown", default_target=40) == (40, 12000, True)


# ---------------------------------------------------------------- ffmpeg ----
def test_probe_duration_parses_float_output() -> None:
    def runner(cmd, *, timeout):
        return subprocess.CompletedProcess(cmd, 0, stdout=b"123.45\n", stderr=b"")

    assert probe_duration("in.mp4", runner=runner) == pytest.approx(123.45)


def test_probe_duration_reports_failure() -> None:
    def runner(cmd, *, timeout):
        return subprocess.CompletedProcess(cmd, 1, stdout=b"", stderr=b"boom")

    with pytest.raises(ClipError) as exc:
        probe_duration("in.mp4", runner=runner)
    assert "ffprobe failed" in str(exc.value)


def test_probe_duration_reports_bad_output() -> None:
    def runner(cmd, *, timeout):
        return subprocess.CompletedProcess(cmd, 0, stdout=b"N/A\n", stderr=b"")

    with pytest.raises(ClipError):
        probe_duration("in.mp4", runner=runner)


def test_render_command_reframes_9_16_and_burns_captions(tmp_path) -> None:
    sub = tmp_path / "captions.ass"
    cmd = clip_render_command(
        "in put.mp4", tmp_path / "out.mp4", start=12.5, duration=30, ass_path=sub, crf=24
    )
    assert cmd[0] == "ffmpeg"
    vf = cmd[cmd.index("-vf") + 1]
    assert "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280" in vf
    assert "subtitles=filename=" in vf
    assert "captions.ass" in vf
    assert cmd[cmd.index("-crf") + 1] == "24"
    assert cmd[cmd.index("-ss") + 1] == "12.50"
    assert cmd[cmd.index("-t") + 1] == "30.00"
    assert cmd[-1] == str(tmp_path / "out.mp4")


def test_render_command_without_captions_has_no_subtitles() -> None:
    cmd = clip_render_command("in.mp4", "out.mp4", start=0, duration=10)
    assert "subtitles" not in cmd[cmd.index("-vf") + 1]
    assert "-af" not in cmd


def test_render_command_can_clean_audio() -> None:
    cmd = clip_render_command(
        "in.mp4", "out.mp4", start=0, duration=10, clean_audio=True
    )
    assert cmd[cmd.index("-af") + 1] == clips_mod._AUDIO_CLEAN_FILTER
    assert "loudnorm" in cmd[cmd.index("-af") + 1]
    assert cmd.index("-af") < cmd.index("-c:a")


# ------------------------------------------------------------------ job -----
class FakeUploader(ClipUploader):
    def __init__(self) -> None:
        super().__init__(None, None)
        self.videos: list[str] = []
        self.images: list[str] = []

    @property
    def backend(self) -> str:
        return "fake"

    def upload_video(self, path, *, name, folder) -> str:
        self.videos.append(f"https://cdn.example/{folder}/{name}")
        return self.videos[-1]

    def upload_image(self, path, *, name, folder) -> str:
        self.images.append(f"https://cdn.example/{folder}/{name}")
        return self.images[-1]


class FakeTranscriber:
    def __init__(self, transcript: Transcript | None = None) -> None:
        self.transcript = transcript or _transcript()
        self.closed = False

    def transcribe_detailed(self, audio_path: str) -> Transcript:
        return self.transcript

    def close(self) -> None:
        self.closed = True


def _fake_runner_creating_outputs(audio_ok: bool = True):
    calls: list[list[str]] = []

    def runner(cmd: list[str], *, timeout: int) -> subprocess.CompletedProcess[bytes]:
        calls.append(list(cmd))
        if cmd[0] == "ffprobe":
            return subprocess.CompletedProcess(cmd, 0, stdout=b"150.0\n", stderr=b"")
        if cmd[0] == "ffmpeg":
            target = Path(cmd[-1])
            target.parent.mkdir(parents=True, exist_ok=True)
            if target.suffix == ".m4a":
                if audio_ok:
                    target.write_bytes(b"audio")
            else:
                target.write_bytes(b"rendered")
            return subprocess.CompletedProcess(cmd, 0, stdout=b"", stderr=b"")
        raise AssertionError(cmd)

    return runner, calls


def _job() -> dict[str, object]:
    return {
        "id": JOB,
        "user_id": USER,
        "account_id": ACCOUNT,
        "source_url": "https://cdn.example/source.mp4",
        "source_title": "My long talk",
        "caption_style": "bold",
        "clip_count": 2,
    }


def _db(tmp_path: Path) -> FakeDb:
    state = {"updates": [], "clips": [], "logs": []}

    def insert_clips(rows):
        state["clips"].append(rows)
        return [rows]

    def update_clip_jobs(payload):
        state["updates"].append(payload)
        return [{"id": JOB, **payload["values"]}]

    def insert_logs(row):
        state["logs"].append(row)
        return []

    db = FakeDb(
        {
            "select:brand_config": lambda kw: [
                {
                    "brand_id": ACCOUNT,
                    "user_id": USER,
                    "ai_provider": "openrouter",
                    "ai_primary_model": "m",
                    "ai_fallback_model": None,
                    "ai_requests_per_minute": 600,
                    "apify_actor_id": "a",
                    "scrape_interval_hours": 24,
                    "notify_on_success": False,
                    "notify_on_failure": False,
                    "notify_summary": False,
                    "transcribe_provider": "local",
                }
            ],
            "select:connections": lambda kw: [],
            "insert:clips": insert_clips,
            "update:clip_jobs": update_clip_jobs,
            "insert:activity_logs": insert_logs,
        }
    )
    db.state = state  # type: ignore[attr-defined]
    return db


def test_process_clip_job_renders_and_uploads_clips(make_settings, tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(shutil, "which", lambda name: "/usr/bin/" + name)
    settings = make_settings(download_dir=str(tmp_path))
    db = _db(tmp_path)

    def downloader(url: str, vid: str):
        path = tmp_path / "source.mp4"
        path.write_bytes(b"video")
        return SimpleNamespace(path=str(path), size_bytes=5)

    runner, calls = _fake_runner_creating_outputs()
    uploader = FakeUploader()
    transcriber = FakeTranscriber()

    inserted = process_clip_job(
        settings,
        db,
        _job(),
        cloud=None,
        uploader=uploader,
        runner=runner,
        transcriber_factory=lambda *a: transcriber,
        provider_factory=None,
        downloader=downloader,
    )

    assert len(inserted) == 2
    assert len(uploader.videos) == 2
    assert len(uploader.images) == 2
    assert all(c["clip_url"].startswith("https://cdn.example/") for c in inserted)
    assert all(c["thumbnail_url"].startswith("https://cdn.example/") for c in inserted)
    assert inserted[0]["job_id"] == JOB
    assert inserted[0]["caption_style"] == "bold"
    assert 0 <= inserted[0]["score"] <= 100
    assert db.state["updates"][-1]["values"]["status"] == "ready"  # type: ignore[attr-defined]
    assert db.state["clips"] == inserted  # type: ignore[attr-defined]
    assert any("Clip Studio" in log["message"] for log in db.state["logs"])  # type: ignore[attr-defined]
    # audio extract + clip render + thumbnail per clip
    ffmpeg_calls = [c for c in calls if c[0] == "ffmpeg"]
    assert len(ffmpeg_calls) == 1 + 2 * 2
    assert any("subtitles=filename=" in " ".join(c) for c in ffmpeg_calls)
    assert transcriber.closed is True
    # Standard mode cleans the audio track on every render.
    render_calls = [c for c in ffmpeg_calls if "subtitles=filename=" in " ".join(c)]
    assert len(render_calls) == 2
    assert all("-af" in c for c in render_calls)
    # work dir cleaned up
    assert not (tmp_path / f"clip-{JOB}").exists()


def test_process_clip_job_hook_title_and_box_captions(
    make_settings, tmp_path, monkeypatch
) -> None:
    monkeypatch.setattr(shutil, "which", lambda name: "/usr/bin/" + name)
    settings = make_settings(download_dir=str(tmp_path))
    db = _db(tmp_path)

    def downloader(url: str, vid: str):
        path = tmp_path / "source.mp4"
        path.write_bytes(b"video")
        return SimpleNamespace(path=str(path), size_bytes=5)

    seen: list[dict[str, object]] = []
    original = clips_mod.build_ass_captions

    def spy(*args, **kwargs):
        seen.append(dict(kwargs))
        return original(*args, **kwargs)

    monkeypatch.setattr(clips_mod, "build_ass_captions", spy)
    runner, calls = _fake_runner_creating_outputs()
    uploader = FakeUploader()
    job = {
        **_job(),
        "mode": "deep",
        "hook_title": True,
        "caption_style": "box",
        "clip_count": 1,
    }
    inserted = process_clip_job(
        settings,
        db,
        job,
        cloud=None,
        uploader=uploader,
        runner=runner,
        transcriber_factory=lambda *a: FakeTranscriber(),
        provider_factory=None,
        downloader=downloader,
    )
    assert len(inserted) == 1
    assert inserted[0]["caption_style"] == "box"
    assert seen and seen[0]["show_title"] is True
    assert seen[0]["style"] == "box"
    assert str(seen[0]["title"])
    ass_files = list((tmp_path / f"clip-{JOB}").glob("*.ass"))
    assert ass_files == []  # cleaned up with the work dir
    render_calls = [c for c in calls if c[0] == "ffmpeg" and "subtitles=filename=" in " ".join(c)]
    assert len(render_calls) == 1
    assert "-af" in render_calls[0]


def test_process_clip_job_quick_mode_skips_audio_cleanup(
    make_settings, tmp_path, monkeypatch
) -> None:
    monkeypatch.setattr(shutil, "which", lambda name: "/usr/bin/" + name)
    settings = make_settings(download_dir=str(tmp_path))
    db = _db(tmp_path)

    def downloader(url: str, vid: str):
        path = tmp_path / "source.mp4"
        path.write_bytes(b"video")
        return SimpleNamespace(path=str(path), size_bytes=5)

    runner, calls = _fake_runner_creating_outputs()
    job = {**_job(), "mode": "quick", "clip_count": 1, "hook_title": "false"}
    inserted = process_clip_job(
        settings,
        db,
        job,
        cloud=None,
        uploader=FakeUploader(),
        runner=runner,
        transcriber_factory=lambda *a: FakeTranscriber(),
        provider_factory=None,
        downloader=downloader,
    )
    assert len(inserted) == 1
    render_calls = [c for c in calls if c[0] == "ffmpeg" and "subtitles=filename=" in " ".join(c)]
    assert render_calls and all("-af" not in c for c in render_calls)


def test_process_clip_job_without_stt_still_renders_even_clips(
    make_settings, tmp_path, monkeypatch
) -> None:
    monkeypatch.setattr(shutil, "which", lambda name: "/usr/bin/" + name)
    settings = make_settings(download_dir=str(tmp_path))
    db = _db(tmp_path)

    def downloader(url: str, vid: str):
        path = tmp_path / "source.mp4"
        path.write_bytes(b"video")
        return SimpleNamespace(path=str(path), size_bytes=5)

    runner, calls = _fake_runner_creating_outputs(audio_ok=False)
    uploader = FakeUploader()

    inserted = process_clip_job(
        settings,
        db,
        _job(),
        cloud=None,
        uploader=uploader,
        runner=runner,
        transcriber_factory=lambda *a: (_ for _ in ()).throw(AssertionError("no STT")),
        provider_factory=None,
        downloader=downloader,
    )
    assert len(inserted) == 2
    ffmpeg_calls = [c for c in calls if c[0] == "ffmpeg"]
    assert all("subtitles=filename=" not in " ".join(c) for c in ffmpeg_calls)


def test_process_clip_job_fails_cleanly_without_ffmpeg(
    make_settings, tmp_path, monkeypatch
) -> None:
    monkeypatch.setattr(shutil, "which", lambda name: None)
    settings = make_settings(download_dir=str(tmp_path))
    db = _db(tmp_path)
    with pytest.raises(ClipError) as exc:
        process_clip_job(
            settings,
            db,
            _job(),
            cloud=None,
            uploader=FakeUploader(),
            runner=_fake_runner_creating_outputs()[0],
            transcriber_factory=lambda *a: FakeTranscriber(),
            provider_factory=None,
            downloader=lambda url, vid: SimpleNamespace(path=str(tmp_path / "x"), size_bytes=0),
        )
    assert "ffmpeg is not installed" in str(exc.value)
    assert not (tmp_path / f"clip-{JOB}").exists()


def test_process_clip_job_reports_download_failure(make_settings, tmp_path, monkeypatch) -> None:
    from reelflow_worker.errors import DownloadError

    monkeypatch.setattr(shutil, "which", lambda name: "/usr/bin/" + name)
    settings = make_settings(download_dir=str(tmp_path))
    db = _db(tmp_path)

    def broken(url: str, vid: str):
        raise DownloadError("agent offline")

    with pytest.raises(ClipError) as exc:
        process_clip_job(
            settings,
            db,
            _job(),
            cloud=None,
            uploader=FakeUploader(),
            runner=_fake_runner_creating_outputs()[0],
            transcriber_factory=lambda *a: FakeTranscriber(),
            provider_factory=None,
            downloader=broken,
        )
    assert "could not download" in str(exc.value)


def test_clips_cycle_marks_failed_job(make_settings, monkeypatch) -> None:
    settings = make_settings()
    claimed = {"done": False}

    def select_jobs(kw):
        if not claimed["done"]:
            claimed["done"] = True
            return [dict(_job(), status="queued")]
        return []

    logs: list[list[dict]] = []
    updates: list[dict] = []
    db = FakeDb(
        {
            "update:clip_jobs": lambda payload: (
                updates.append(payload) or [dict(_job(), **payload["values"])]
            ),
            "select:clip_jobs": select_jobs,
            "select:brand_config": lambda kw: [],
            "select:connections": lambda kw: [],
            "insert:activity_logs": lambda row: (logs.append(row) or []),
        }
    )
    monkeypatch.setattr(shutil, "which", lambda name: None)
    totals = clips_cycle(
        settings,
        db,
        uploader_factory=lambda s, c: FakeUploader(),
        downloader=lambda url, vid: SimpleNamespace(path="x", size_bytes=0),
    )
    assert totals["jobs"] == 1
    assert totals["failed"] == 1
    assert totals["clips"] == 0
    statuses = [u["values"].get("status") for u in updates if "status" in u["values"]]
    assert "failed" in statuses
    failed_update = next(u for u in updates if u["values"].get("status") == "failed")
    assert "ffmpeg" in failed_update["values"]["error"]
    assert any(row.get("level") == "error" for row in logs)


def test_clips_cycle_does_nothing_with_empty_queue(make_settings) -> None:
    settings = make_settings()
    db = FakeDb(
        {
            "update:clip_jobs": lambda payload: [],
            "select:clip_jobs": lambda kw: [],
        }
    )
    totals = clips_cycle(settings, db, uploader_factory=lambda s, c: FakeUploader())
    assert totals == {"jobs": 0, "clips": 0, "failed": 0, "rehosted": 0}


def test_clips_cycle_can_rehost_thumbnails_with_cloud_client(make_settings) -> None:
    settings = make_settings(thumbnail_rehost_batch=2)
    cloud = object()
    db = FakeDb(
        {
            "update:clip_jobs": lambda payload: [],
            "select:clip_jobs": lambda kw: [],
            "select:videos": lambda kw: [],
        }
    )
    totals = clips_cycle(settings, db, cloud=cloud, uploader_factory=lambda s, c: FakeUploader())
    assert totals["rehosted"] == 0
    assert any(call[0] == "select" and call[1] == "videos" for call in db.calls)


def test_clip_module_exposes_audio_extract_command(tmp_path) -> None:
    cmd = clips_mod.audio_extract_command("in.mp4", tmp_path / "a.m4a", max_seconds=30)
    assert cmd[0] == "ffmpeg"
    assert cmd[cmd.index("-ac") + 1] == "1"
    assert cmd[cmd.index("-ar") + 1] == "16000"
    assert cmd[-1].endswith("a.m4a")
