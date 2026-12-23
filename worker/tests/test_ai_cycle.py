"""Tests for AI description generation and the describe cycle."""

from __future__ import annotations

import httpx
import pytest
from reelflow_worker.ai import AIError, OpenAICompatibleProvider, parse_model_output
from reelflow_worker.scheduler import describe_cycle

from tests.helpers import FakeDb, encrypt_for

USER = "a0000000-0000-0000-0000-00000000000a"
ACCOUNT = "a1000000-0000-0000-0000-000000000001"
CONNECTION = "c0000000-0000-0000-0000-000000000001"

ACCOUNT_ROW = {
    "id": ACCOUNT, "user_id": USER, "name": "Brand", "timezone": "UTC",
    "videos_per_day": 2, "posting_times": [], "enabled_platforms": ["youtube"],
    "queue_mode": "newest_first", "max_attempts": 5, "paused": False,
}
VIDEO_ROW = {
    "id": "00000000-0000-0000-0000-000000000001", "user_id": USER, "account_id": ACCOUNT,
    "tiktok_profile_id": None, "video_url": "https://tiktok.com/v/1",
    "title": "raw caption", "description": "",
}


# ------------------------------------------------------------ parsing -------
def test_parse_model_output_json() -> None:
    meta = parse_model_output('{"title": "Hello", "description": "World #fun"}')
    assert (meta.title, meta.description) == ("Hello", "World #fun")


def test_parse_model_output_json_in_code_fence() -> None:
    text = "```json\n{\"title\": \"T\", \"description\": \"D\"}\n```"
    meta = parse_model_output(text)
    assert (meta.title, meta.description) == ("T", "D")


def test_parse_model_output_json_with_prose_around_it() -> None:
    text = 'Sure! {"title": "T", "description": "D"} hope that helps'
    meta = parse_model_output(text)
    assert (meta.title, meta.description) == ("T", "D")


def test_parse_model_output_plain_text_fallback() -> None:
    meta = parse_model_output("My title line\nsecond line\nthird line")
    assert meta.title == "My title line"
    assert "second line" in meta.description


def test_parse_model_output_empty_is_an_error() -> None:
    with pytest.raises(AIError, match="empty"):
        parse_model_output("   \n  ")


def test_parse_model_output_falls_back_when_json_fields_are_not_strings() -> None:
    meta = parse_model_output('{"title": 1, "description": "x"}')
    assert meta.title  # treated as plain text rather than crashing


# ------------------------------------------------------------ provider ------
def chat_transport(
    capture: dict, status: int = 200, content: str = '{"title":"T","description":"D"}'
):
    def handler(request: httpx.Request) -> httpx.Response:
        capture["auth"] = request.headers.get("Authorization")
        capture["body"] = request.read()
        return httpx.Response(status, json={"choices": [{"message": {"content": content}}]})

    return httpx.MockTransport(handler)


def test_openrouter_request_shape(make_settings) -> None:
    settings = make_settings()
    capture: dict = {}
    provider = OpenAICompatibleProvider(
        "openrouter", settings.openrouter_base_url, "sk-or-key", "openai/gpt-4o-mini",
        transport=chat_transport(capture),
    )
    meta = provider.generate("a caption", theme="fitness")
    assert (meta.title, meta.description) == ("T", "D")
    assert capture["auth"] == "Bearer sk-or-key"
    assert b"openai/gpt-4o-mini" in capture["body"]
    assert b"fitness" in capture["body"]


def test_provider_http_error_surfaces_message(make_settings) -> None:
    settings = make_settings()

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"error": {"message": "rate limited"}})

    provider = OpenAICompatibleProvider(
        "openrouter", settings.openrouter_base_url, "k", "m", transport=httpx.MockTransport(handler)
    )
    with pytest.raises(AIError, match="429.*rate limited"):
        provider.generate("c", theme=None)


def test_provider_bad_shape_is_an_error(make_settings) -> None:
    settings = make_settings()
    provider = OpenAICompatibleProvider(
        "openrouter", settings.openrouter_base_url, "k", "m",
        transport=chat_transport({}, content="not used"),
    )
    # simulate a malformed body by pointing at a transport that returns junk
    provider._client = httpx.Client(  # noqa: SLF001 - test rewires the transport
        base_url=provider._client.base_url,
        transport=httpx.MockTransport(lambda r: httpx.Response(200, json={"nope": True})),
    )
    with pytest.raises(AIError, match="unexpected response shape"):
        provider.generate("c", theme=None)


# ------------------------------------------------------------ cycle ---------
def make_db(
    make_settings, *, provider: str = "openrouter", token: str | None = "ai-key"
) -> tuple[FakeDb, object]:
    settings = make_settings()
    kind = provider
    cipher_row = encrypt_for(settings, CONNECTION, token) if token else None
    routes = {
        "select:accounts": lambda kw: [dict(ACCOUNT_ROW)],
        "select:videos": lambda kw: [dict(VIDEO_ROW)],
        "select:brand_config": lambda kw: [{
            "brand_id": ACCOUNT,
            "user_id": USER,
            "ai_provider": provider,
            "ai_primary_model": "my-model",
            "ai_fallback_model": None,
            "ai_requests_per_minute": 600,
            "apify_actor_id": "a",
            "scrape_interval_hours": 24,
            "notify_on_success": False,
            "notify_on_failure": False,
            "notify_summary": False,
            "transcribe_provider": "local",
        }],
        "select:connections": lambda kw: (
            [{
                "id": CONNECTION, "user_id": USER, "account_id": ACCOUNT, "kind": kind,
                "label": "default", "priority": 0, "secret_ciphertext": cipher_row,
                "metadata": {}, "status": "connected",
            }] if cipher_row else []
        ),
        "select:tiktok_profiles": lambda kw: [],
        "update:videos": lambda payload: [],
        "insert:activity_logs": lambda rows: [],
    }
    return FakeDb(routes), settings


def test_describe_cycle_updates_video(make_settings) -> None:
    db, settings = make_db(make_settings)
    calls = []

    class FakeProvider:
        name = "openrouter"

        def generate(self, caption: str, *, theme: str | None, transcript: str | None = None):
            calls.append((caption, theme))
            from reelflow_worker.models import GeneratedMeta

            return GeneratedMeta(title="AI title", description="AI description")

    totals = describe_cycle(
        settings, db, provider_factory=lambda *a: FakeProvider(), sleep=lambda s: None
    )
    assert totals == {"accounts": 1, "described": 1, "failed": 0}
    assert calls and calls[0][0] == "raw caption"
    updates = [c for c in db.calls if c[0] == "update" and c[1] == "videos"]
    assert updates[0][2]["values"]["title"] == "AI title"
    assert updates[0][2]["values"]["description"] == "AI description"


def test_describe_cycle_without_key_logs_and_skips(make_settings) -> None:
    db, settings = make_db(make_settings, token=None)
    totals = describe_cycle(settings, db, provider_factory=lambda *a: None, sleep=lambda s: None)
    assert totals["described"] == 0
    warns = [c for c in db.calls if c[0] == "insert" and c[1] == "activity_logs"]
    assert warns and "no openrouter API key" in warns[0][2]["message"]


def test_describe_cycle_counts_provider_failures(make_settings) -> None:
    db, settings = make_db(make_settings)

    class Broken:
        name = "openrouter"

        def generate(self, caption: str, *, theme: str | None, transcript: str | None = None):
            raise AIError("quota exhausted")

    totals = describe_cycle(
        settings, db, provider_factory=lambda *a: Broken(), sleep=lambda s: None
    )
    assert totals == {"accounts": 1, "described": 0, "failed": 1}


def test_describe_cycle_uses_nvidia_model_when_chosen(make_settings) -> None:
    db, settings = make_db(make_settings, provider="nvidia")
    seen = {}

    def factory(kind, key, model, _settings):
        seen["kind"], seen["model"] = kind, model
        from reelflow_worker.models import GeneratedMeta

        class P:
            name = "nvidia"

            def generate(self, caption: str, *, theme: str | None, transcript: str | None = None):
                return GeneratedMeta(title="t", description="d")

        return P()

    describe_cycle(settings, db, provider_factory=factory, sleep=lambda s: None)
    assert seen["kind"] == "nvidia"
    assert seen["model"] == "my-model"  # per-user override wins over the default


# ------------------------------------------------------- transcription ------
def _add_groq_row(db, settings) -> None:
    """Give the fake connections route both the AI key and a groq STT key."""
    db.routes["select:connections"] = lambda kw: [
        {
            "id": CONNECTION, "user_id": USER, "account_id": ACCOUNT, "kind": "openrouter",
            "label": "default", "priority": 0,
            "secret_ciphertext": encrypt_for(settings, CONNECTION, "ai-key"),
            "metadata": {}, "status": "connected",
        },
        {
            "id": CONNECTION, "user_id": USER, "account_id": ACCOUNT, "kind": "groq",
            "label": "stt", "priority": 0,
            "secret_ciphertext": encrypt_for(settings, CONNECTION, "groq-key"),
            "metadata": {}, "status": "connected",
        },
    ]


def test_transcribe_client_parses_text(tmp_path) -> None:
    from reelflow_worker.transcribe import TranscribeClient

    captured: dict = {}
    audio = tmp_path / "v-audio.m4a"
    audio.write_bytes(b"audio")

    def handler(request: httpx.Request) -> httpx.Response:
        captured["auth"] = request.headers.get("Authorization")
        assert b"whisper-large-v3" in request.read()  # multipart carries the model
        return httpx.Response(200, json={"text": " hello world "})

    client = TranscribeClient(
        base_url="https://api.groq.com/openai/v1", api_key="gsk", model="whisper-large-v3",
        transport=httpx.MockTransport(handler),
    )
    assert client.transcribe(audio) == "hello world"
    assert captured["auth"] == "Bearer gsk"


def test_transcribe_client_http_error_raises(tmp_path) -> None:
    from reelflow_worker.errors import TranscribeError
    from reelflow_worker.transcribe import TranscribeClient

    audio = tmp_path / "v-audio.m4a"
    audio.write_bytes(b"audio")
    client = TranscribeClient(
        base_url="https://api.groq.com/openai/v1", api_key="gsk", model="whisper-large-v3",
        transport=httpx.MockTransport(
            lambda r: httpx.Response(401, json={"error": {"message": "bad key"}})
        ),
    )
    with pytest.raises(TranscribeError, match="HTTP 401 bad key"):
        client.transcribe(audio)


def test_describe_cycle_transcribes_audio_and_passes_transcript(
    make_settings, monkeypatch, tmp_path
) -> None:
    """Injected transcriber: transcript reaches the AI, audio file is deleted."""
    import reelflow_worker.scheduler as sched
    from reelflow_worker.models import DownloadedAudio, GeneratedMeta

    db, settings = make_db(make_settings)
    audio_file = tmp_path / "v-audio.m4a"
    audio_file.write_bytes(b"audio")
    monkeypatch.setattr(
        sched, "download_audio",
        lambda *a, **k: DownloadedAudio(path=str(audio_file), size_bytes=4),
    )
    removed: list[str] = []
    monkeypatch.setattr(sched, "remove_file", lambda p: removed.append(str(p)))

    seen: dict = {}

    class StubTranscriber:
        def transcribe(self, path: str) -> str:
            seen["path"] = path
            return "spoken words"

    captured: dict = {}

    class P:
        name = "openrouter"

        def generate(self, caption: str, *, theme: str | None, transcript: str | None = None):
            captured.update(caption=caption, theme=theme, transcript=transcript)
            return GeneratedMeta(title="t", description="d")

    totals = sched.describe_cycle(
        settings, db,
        provider_factory=lambda *a: P(),
        transcriber_factory=lambda *a: StubTranscriber(),
        sleep=lambda s: None,
    )
    assert totals == {"accounts": 1, "described": 1, "failed": 0}
    assert captured == {"caption": "raw caption", "theme": None, "transcript": "spoken words"}
    assert seen["path"] == str(audio_file)
    assert removed == [str(audio_file)]  # audio deleted after transcription


def test_describe_cycle_falls_back_when_transcription_fails(
    make_settings, monkeypatch, tmp_path
) -> None:
    import reelflow_worker.scheduler as sched
    from reelflow_worker.errors import DownloadError, TranscribeError
    from reelflow_worker.models import GeneratedMeta

    db, settings = make_db(make_settings)

    def boom(*a, **k):
        raise DownloadError("no audio track")

    monkeypatch.setattr(sched, "download_audio", boom)

    class Failing:
        def transcribe(self, path: str) -> str:
            raise TranscribeError("no speech detected")

    captured: dict = {}

    class P:
        name = "openrouter"

        def generate(self, caption: str, *, theme: str | None, transcript: str | None = None):
            captured["transcript"] = transcript
            return GeneratedMeta(title="t", description="d")

    totals = sched.describe_cycle(
        settings, db,
        provider_factory=lambda *a: P(),
        transcriber_factory=lambda *a: Failing(),
        sleep=lambda s: None,
    )
    assert totals == {"accounts": 1, "described": 1, "failed": 0}
    assert captured["transcript"] is None  # caption-only fallback
    warns = [c for c in db.calls if c[0] == "insert" and c[1] == "activity_logs"]
    assert any("transcription skipped" in c[2]["message"] for c in warns)


def test_local_stt_unavailable_logs_and_falls_back_to_caption_only(
    make_settings, monkeypatch
) -> None:
    """No faster-whisper installed: nothing is downloaded, caption-only + clear log."""
    import reelflow_worker.scheduler as sched
    from reelflow_worker.models import GeneratedMeta

    db, settings = make_db(make_settings)
    downloaded: list[str] = []
    monkeypatch.setattr(sched, "download_audio", lambda *a, **k: downloaded.append("x"))

    captured: dict = {}

    class P:
        name = "openrouter"

        def generate(self, caption: str, *, theme: str | None, transcript: str | None = None):
            captured["transcript"] = transcript
            return GeneratedMeta(title="t", description="d")

    totals = sched.describe_cycle(
        settings, db, provider_factory=lambda *a: P(), sleep=lambda s: None
    )
    assert totals == {"accounts": 1, "described": 1, "failed": 0}
    assert captured["transcript"] is None
    assert downloaded == []  # nothing downloaded when local STT is unavailable
    warns = [c for c in db.calls if c[0] == "insert" and c[1] == "activity_logs"]
    assert any("local transcription unavailable" in c[2]["message"] for c in warns)


def test_describe_cycle_uses_groq_when_configured(
    make_settings, monkeypatch, tmp_path
) -> None:
    import reelflow_worker.scheduler as sched
    from reelflow_worker.models import DownloadedAudio, GeneratedMeta

    db, settings = make_db(make_settings)
    _add_groq_row(db, settings)
    # Update brand_config to use groq for transcription
    db.routes["select:brand_config"] = lambda kw: [{
        "brand_id": ACCOUNT,
        "user_id": USER,
        "ai_provider": "openrouter",
        "ai_primary_model": "my-model",
        "ai_fallback_model": None,
        "ai_requests_per_minute": 600,
        "apify_actor_id": "a",
        "scrape_interval_hours": 24,
        "notify_on_success": False,
        "notify_on_failure": False,
        "notify_summary": False,
        "transcribe_provider": "groq",
    }]
    settings = settings.model_copy(update={"transcribe_provider": "groq"})
    audio_file = tmp_path / "v-audio.m4a"
    audio_file.write_bytes(b"audio")
    monkeypatch.setattr(
        sched, "download_audio",
        lambda *a, **k: DownloadedAudio(path=str(audio_file), size_bytes=4),
    )
    monkeypatch.setattr(sched, "remove_file", lambda p: None)

    client_kwargs: dict = {}

    class StubClient:
        def __init__(self, **kwargs) -> None:
            client_kwargs.update(kwargs)

        def transcribe(self, path: str) -> str:
            return "cloud words"

    monkeypatch.setattr(sched, "TranscribeClient", StubClient)

    captured: dict = {}

    class P:
        name = "openrouter"

        def generate(self, caption: str, *, theme: str | None, transcript: str | None = None):
            captured["transcript"] = transcript
            return GeneratedMeta(title="t", description="d")

    sched.describe_cycle(
        settings, db, provider_factory=lambda *a: P(), sleep=lambda s: None
    )
    assert captured["transcript"] == "cloud words"
    assert client_kwargs["api_key"] == "groq-key"
    assert client_kwargs["model"] == settings.transcribe_model


def test_describe_cycle_groq_without_key_falls_back(make_settings) -> None:
    import reelflow_worker.scheduler as sched
    from reelflow_worker.models import GeneratedMeta

    db, settings = make_db(make_settings)
    # Update brand_config to use groq for transcription
    db.routes["select:brand_config"] = lambda kw: [{
        "brand_id": ACCOUNT,
        "user_id": USER,
        "ai_provider": "openrouter",
        "ai_primary_model": "my-model",
        "ai_fallback_model": None,
        "ai_requests_per_minute": 600,
        "apify_actor_id": "a",
        "scrape_interval_hours": 24,
        "notify_on_success": False,
        "notify_on_failure": False,
        "notify_summary": False,
        "transcribe_provider": "groq",
    }]
    settings = settings.model_copy(update={"transcribe_provider": "groq"})
    # Don't add a groq connection - this tests the "no groq key" case
    db.routes["select:connections"] = lambda kw: [
        {
            "id": CONNECTION, "user_id": USER, "account_id": ACCOUNT, "kind": "openrouter",
            "label": "default", "priority": 0,
            "secret_ciphertext": encrypt_for(settings, CONNECTION, "ai-key"),
            "metadata": {}, "status": "connected",
        },
    ]

    captured: dict = {}

    class P:
        name = "openrouter"

        def generate(self, caption: str, *, theme: str | None, transcript: str | None = None):
            captured["transcript"] = transcript
            return GeneratedMeta(title="t", description="d")

    totals = sched.describe_cycle(
        settings, db, provider_factory=lambda *a: P(), sleep=lambda s: None
    )
    assert totals == {"accounts": 1, "described": 1, "failed": 0}
    assert captured["transcript"] is None
    infos = [c for c in db.calls if c[0] == "insert" and c[1] == "activity_logs"]
    assert any("no groq API key is connected" in c[2]["message"] for c in infos)


def test_local_transcriber_missing_dependency_is_a_clean_error(
    monkeypatch, tmp_path
) -> None:
    import sys

    from reelflow_worker.errors import TranscribeError
    from reelflow_worker.local_transcribe import LocalTranscriber

    monkeypatch.setitem(sys.modules, "faster_whisper", None)
    audio = tmp_path / "a.m4a"
    audio.write_bytes(b"x")
    with pytest.raises(TranscribeError, match="faster-whisper is not installed"):
        LocalTranscriber("tiny-no-dep").transcribe(str(audio))


def test_normalise_model_id_strips_openrouter_suffix_for_nvidia() -> None:
    from reelflow_worker.ai import normalise_model_id

    assert (
        normalise_model_id("nvidia", "nvidia/nemotron-3.5-lightning:free")
        == "nemotron-3.5-lightning"
    )
    assert (
        normalise_model_id("nvidia", "meta/llama-3.1-8b-instruct")
        == "meta/llama-3.1-8b-instruct"
    )
    assert normalise_model_id("nvidia", "  ") is None
    # OpenRouter keeps its namespace and pricing suffix untouched
    assert (
        normalise_model_id("openrouter", "nvidia/nemotron-3.5-lightning:free")
        == "nvidia/nemotron-3.5-lightning:free"
    )
    assert normalise_model_id("openrouter", None) is None
