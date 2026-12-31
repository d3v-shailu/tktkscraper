"""HTTP surface of the worker: liveness/readiness plus the Phase 2 scheduler."""

from __future__ import annotations

import logging
import threading
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI
from fastapi.responses import JSONResponse

from . import REQUIRED_SCHEMA_VERSION, __version__
from .config import Settings
from .errors import ReelflowError
from .supabase_rest import SupabaseRest, eq

log = logging.getLogger(__name__)


def check_schema(db: SupabaseRest) -> int:
    """Return the database schema version, raising ReelflowError when unusable."""
    rows = db.select("app_meta", columns="value", filters={"key": eq("schema_version")}, limit=1)
    if not rows:
        raise ReelflowError("schema_version not found - run the migrations in supabase/migrations")
    try:
        return int(rows[0]["value"])
    except (KeyError, ValueError) as exc:
        raise ReelflowError("schema_version is not a number") from exc


# The scheduled describe/upload jobs and the fast "runnow" tick are separate
# APScheduler jobs, so they can overlap and process the same pending video
# twice concurrently - each pass's download cleanup then deletes the other
# pass's in-flight yt-dlp .part file ("Unable to rename file ..."). Serialize
# every pipeline cycle in-process so a pass finishes before the next starts.
_CYCLE_LOCK = threading.Lock()
_PIPELINE_KINDS = frozenset({"scrape", "describe", "upload", "clips", "runnow"})
# How long a skipped-over pass waits for the running one before giving up; the
# next poll tick retries anyway (a skipped runnow request is not consumed).
_CYCLE_LOCK_WAIT_SECONDS = 2.0


def _run_job(settings: Settings, kind: str) -> None:
    """Job entry point: fresh DB client per run so a hung request cannot poison the next."""
    import time as _time

    from .analytics import metrics_cycle
    from .health import connections_cycle
    from .hygiene import record_heartbeat
    from .scheduler import describe_cycle, scrape_cycle, upload_cycle

    db = SupabaseRest(
        settings.supabase_url,
        settings.supabase_service_role_key.get_secret_value(),
        timeout=settings.request_timeout_seconds,
    )
    started = _time.monotonic()
    locked_here = False
    try:
        if kind in _PIPELINE_KINDS:
            # Serialize pipeline passes; see _CYCLE_LOCK.
            if not _CYCLE_LOCK.acquire(timeout=_CYCLE_LOCK_WAIT_SECONDS):
                log.warning(
                    "cycle %s skipped - another pipeline pass is still running",
                    kind,
                )
                return
            locked_here = True
        if kind == "scrape":
            summary: object = scrape_cycle(settings, db)
        elif kind == "describe":
            summary = describe_cycle(settings, db)
        elif kind == "connections":
            summary = connections_cycle(settings, db)
        elif kind == "metrics":
            summary = metrics_cycle(settings, db)
        elif kind == "clips":
            from .clips import clips_cycle

            summary = clips_cycle(settings, db)
        elif kind == "hygiene":
            from .hygiene import storage_cleanup_cycle

            summary = storage_cleanup_cycle(settings, db)
        elif kind == "runnow":
            from .run_requests import consume_pending_run_request

            summary = consume_pending_run_request(settings, db)
            if summary is None:
                log.info("no pending run requests - nothing to run now")
        else:
            summary = upload_cycle(settings, db)
        log.info("cycle %s finished in %.1fs: %s", kind, _time.monotonic() - started, summary)
    except Exception:  # noqa: BLE001 - a job must never kill the scheduler
        log.exception("cycle %s crashed", kind)
    finally:
        if locked_here:
            _CYCLE_LOCK.release()
        record_heartbeat(db, __version__)
        db.close()


def build_scheduler(settings: Settings) -> Any:
    """Background scheduler running the three cycles at their poll intervals."""
    from apscheduler.schedulers.background import BackgroundScheduler

    scheduler = BackgroundScheduler(timezone="UTC")
    scheduler.add_job(
        lambda: _run_job(settings, "scrape"),
        "interval", seconds=settings.scrape_poll_seconds, id="scrape",
        max_instances=1, coalesce=True, misfire_grace_time=60,
    )
    scheduler.add_job(
        lambda: _run_job(settings, "describe"),
        "interval", seconds=settings.describe_poll_seconds, id="describe",
        max_instances=1, coalesce=True, misfire_grace_time=60,
    )
    scheduler.add_job(
        lambda: _run_job(settings, "upload"),
        "interval", seconds=settings.upload_poll_seconds, id="upload",
        max_instances=1, coalesce=True, misfire_grace_time=60,
    )
    scheduler.add_job(
        lambda: _run_job(settings, "clips"),
        "interval", seconds=settings.clips_poll_seconds, id="clips",
        max_instances=1, coalesce=True, misfire_grace_time=60,
    )
    scheduler.add_job(
        lambda: _run_job(settings, "connections"),
        "interval", seconds=settings.connections_poll_seconds, id="connections",
        max_instances=1, coalesce=True, misfire_grace_time=300,
    )
    scheduler.add_job(
        lambda: _run_job(settings, "metrics"),
        "interval", seconds=settings.metrics_poll_seconds, id="metrics",
        max_instances=1, coalesce=True, misfire_grace_time=300,
    )
    scheduler.add_job(
        lambda: _run_job(settings, "hygiene"),
        "interval", seconds=settings.hygiene_poll_seconds, id="hygiene",
        max_instances=1, coalesce=True, misfire_grace_time=600,
    )
    # Fast tick: claims dashboard "run now" requests so a button press starts a
    # full pipeline pass (scrape -> describe -> publish) without waiting for the
    # scheduled intervals. Cheap when nothing is pending; the heartbeat in
    # _run_job also keeps worker_status fresh for the /api/status probe.
    scheduler.add_job(
        lambda: _run_job(settings, "runnow"),
        "interval", seconds=20, id="runnow",
        max_instances=1, coalesce=True, misfire_grace_time=10,
    )
    return scheduler


def create_app(
    settings: Settings,
    db: SupabaseRest | None = None,
    *,
    scheduler: Any | None = None,
    include_scheduler: bool | None = None,
) -> FastAPI:
    client = db or SupabaseRest(
        settings.supabase_url,
        settings.supabase_service_role_key.get_secret_value(),
        timeout=settings.request_timeout_seconds,
    )
    run_scheduler = (
        include_scheduler if include_scheduler is not None else settings.scheduler_enabled
    )
    own_scheduler = scheduler or (build_scheduler(settings) if run_scheduler else None)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> Any:
        if own_scheduler is not None:
            own_scheduler.start()
            log.info("scheduler started")
        yield
        if own_scheduler is not None:
            own_scheduler.shutdown(wait=False)
        if db is None:
            client.close()

    app = FastAPI(
        title="ReelFlow worker",
        version=__version__,
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
    )

    @app.get("/healthz")
    def healthz() -> dict[str, str]:
        return {"status": "ok", "version": __version__}

    @app.get("/readyz")
    def readyz() -> JSONResponse:
        try:
            version = check_schema(client)
        except ReelflowError as exc:
            return JSONResponse({"status": "unavailable", "reason": str(exc)}, status_code=503)
        if version < REQUIRED_SCHEMA_VERSION:
            return JSONResponse(
                {
                    "status": "unavailable",
                    "reason": (
                        f"database schema v{version} is older than "
                        f"required v{REQUIRED_SCHEMA_VERSION}"
                    ),
                },
                status_code=503,
            )
        return JSONResponse({"status": "ready", "schema_version": version})

    return app
