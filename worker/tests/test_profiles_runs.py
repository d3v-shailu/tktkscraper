"""Tests for the profiles/runs repositories."""

from __future__ import annotations

from uuid import uuid4

from reelflow_worker.repositories.profiles import (
    all_profiles,
    get_brand_config,
    list_accounts,
    mark_profile_scraped,
    profiles_due,
)
from reelflow_worker.repositories.runs import (
    finish_scrape_run,
    finish_upload_run,
    start_scrape_run,
    start_upload_run,
)

from tests.helpers import FakeDb

USER = "a0000000-0000-0000-0000-00000000000a"
ACCOUNT = "a1000000-0000-0000-0000-000000000001"


def test_list_accounts_defaults_and_parsing() -> None:
    db = FakeDb({"select:accounts": lambda kw: [{
        "id": ACCOUNT, "user_id": USER, "name": "Brand", "timezone": "Asia/Kolkata",
        "videos_per_day": 3, "posting_times": ["09:00", "18:00"],
        "enabled_platforms": ["youtube"], "queue_mode": "oldest_first",
        "max_attempts": 7, "paused": True,
    }]})
    accounts = list_accounts(db)
    assert len(accounts) == 1
    a = accounts[0]
    assert a.timezone == "Asia/Kolkata"
    assert a.posting_times == ["09:00", "18:00"]
    assert a.enabled_platforms == ["youtube"]
    assert a.paused is True


def test_list_accounts_falls_back_when_platforms_missing() -> None:
    db = FakeDb({"select:accounts": lambda kw: [{
        "id": ACCOUNT, "user_id": USER, "name": "B", "timezone": None,
        "videos_per_day": None, "posting_times": None, "enabled_platforms": None,
        "queue_mode": None, "max_attempts": None, "paused": None,
    }]})
    a = list_accounts(db)[0]
    assert a.timezone == "UTC"
    assert a.videos_per_day == 1
    assert a.enabled_platforms == ["youtube", "instagram", "facebook"]
    assert a.max_attempts == 5


def test_get_brand_config_defaults_when_row_missing() -> None:
    import base64

    from reelflow_worker.config import Settings

    # Valid base64-encoded 32-byte key: "a" * 32 base64 encoded =
    # "YWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWE="
    # Actually need 32 bytes = 44 chars base64. Let's use a proper one.
    settings = Settings(
        supabase_url="https://test.supabase.co",
        supabase_service_role_key=(
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9."
            "eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRlc3QiLCJyb2xlIjoi"
            "c2VydmljZV9yb2xlIiwiaWF0IjoxNjQwOTk1MjAwLCJleHAiOjE5"
            "NTY1NzEyMDB9.test"
        ),  # valid JWT format
        encryption_key=base64.b64encode(b"a" * 32).decode(),  # 32 bytes base64 encoded
    )
    db = FakeDb({"select:brand_config": lambda kw: []})
    s = get_brand_config(db, uuid4(), settings)
    assert s.ai_provider == "openrouter"
    assert s.scrape_interval_hours == 24
    assert s.apify_actor_id == "clockworks~tiktok-scraper"


def test_get_brand_config_reads_row() -> None:
    import base64

    from reelflow_worker.config import Settings

    settings = Settings(
        supabase_url="https://test.supabase.co",
        supabase_service_role_key=(
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9."
            "eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRlc3QiLCJyb2xlIjoi"
            "c2VydmljZV9yb2xlIiwiaWF0IjoxNjQwOTk1MjAwLCJleHAiOjE5"
            "NTY1NzEyMDB9.test"
        ),
        encryption_key=base64.b64encode(b"a" * 32).decode(),
    )
    db = FakeDb({"select:brand_config": lambda kw: [{
        "brand_id": ACCOUNT, "user_id": USER, "ai_provider": "nvidia", "ai_primary_model": "m1",
        "ai_fallback_model": "m2", "ai_requests_per_minute": 5,
        "apify_actor_id": "custom~actor", "scrape_interval_hours": 6,
    }]})
    s = get_brand_config(db, uuid4(), settings)
    assert s.ai_provider == "nvidia"
    assert s.ai_primary_model == "m1"
    assert s.scrape_interval_hours == 6


def test_profiles_due_merges_never_scraped_and_overdue() -> None:
    rows = [
        {"id": "00000000-0000-0000-0000-000000000001", "user_id": USER,
         "account_id": ACCOUNT, "username": "a",
         "theme": None, "video_limit": 10, "active": True,
         "initial_scraped": False, "last_scraped_at": None},
        {"id": "00000000-0000-0000-0000-000000000002", "user_id": USER,
         "account_id": ACCOUNT, "username": "b",
         "theme": "x", "video_limit": 10, "active": True,
         "initial_scraped": True, "last_scraped_at": "2026-01-01T00:00:00+00:00"},
    ]
    db = FakeDb({"select:tiktok_profiles": lambda kw: list(rows)})
    due = profiles_due(db, uuid4(), interval_hours=24)
    assert [p.username for p in due] == ["a", "b"]
    assert due[1].last_scraped_at is not None and due[1].last_scraped_at.year == 2026


def test_profiles_due_deduplicates_overlap() -> None:
    row = {"id": "00000000-0000-0000-0000-000000000001", "user_id": USER,
           "account_id": ACCOUNT, "username": "a",
           "theme": None, "video_limit": 10, "active": True,
           "initial_scraped": False, "last_scraped_at": None}
    db = FakeDb({"select:tiktok_profiles": lambda kw: [row, dict(row)]})
    due = profiles_due(db, uuid4(), interval_hours=24)
    assert len(due) == 1


def test_all_profiles_returns_every_profile() -> None:
    db = FakeDb({"select:tiktok_profiles": lambda kw: [
        {"id": "00000000-0000-0000-0000-000000000001", "user_id": USER,
         "account_id": ACCOUNT, "username": "a",
         "theme": "t", "video_limit": 5, "active": False,
         "initial_scraped": True, "last_scraped_at": None},
    ]})
    profiles = all_profiles(db, uuid4())
    assert profiles[0].active is False
    assert profiles[0].theme == "t"


def test_mark_profile_scraped_sets_both_columns() -> None:
    db = FakeDb({"update:tiktok_profiles": lambda payload: []})
    mark_profile_scraped(db, uuid4())
    update = [c for c in db.calls if c[0] == "update"][0]
    values = update[2]["values"]
    assert values["initial_scraped"] is True
    assert values["initial_scraped_at"] == values["last_scraped_at"]


# ------------------------------------------------------------------- runs ---
def test_scrape_run_round_trip() -> None:
    db = FakeDb({"insert:scrape_runs": lambda rows: [], "update:scrape_runs": lambda p: []})
    run_id = start_scrape_run(db, uuid4(), uuid4(), mode="initial")
    finish_scrape_run(db, run_id, status="succeeded", videos_found=3, videos_new=2)
    insert = [c for c in db.calls if c[0] == "insert"][0]
    assert insert[2]["mode"] == "initial"
    update = [c for c in db.calls if c[0] == "update"][0]
    assert update[2]["values"]["videos_new"] == 2
    assert "finished_at" in update[2]["values"]


def test_upload_run_round_trip_with_error_truncation() -> None:
    db = FakeDb({"insert:upload_runs": lambda rows: [], "update:upload_runs": lambda p: []})
    run_id = start_upload_run(db, uuid4(), uuid4())
    finish_upload_run(db, run_id, status="failed", uploaded=1, failed=2, error="x" * 900)
    update = [c for c in db.calls if c[0] == "update"][0]
    assert len(update[2]["values"]["error"]) == 500
    assert update[2]["values"]["failed"] == 2
