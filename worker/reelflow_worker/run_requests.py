"""Dashboard "run now" requests: claim, run one full pipeline pass, store summary.

The web app inserts into public.run_requests (RLS: own rows only — see migration
0009). The worker's fast "runnow" tick claims pending rows via the
claim_run_requests RPC (service role, atomic FOR UPDATE SKIP LOCKED), runs one
full pass (scrape -> describe -> publish -> connections) via run_all_cycles,
then stores the summary via finish_run_request so the dashboard button can show
the outcome.
"""

from __future__ import annotations

import logging

from .config import Settings
from .supabase_rest import SupabaseRest

log = logging.getLogger(__name__)


def consume_pending_run_request(
    settings: Settings,
    db: SupabaseRest,
) -> dict[str, dict[str, int]] | None:
    """If a run was requested, run one full pass and store the summary.

    Returns the cycle summary when a request was consumed, else None (nothing
    pending — the common case, so the 20s tick stays cheap).
    """
    # Local import: scheduler owns the cycles; keeps app -> run_requests ->
    # scheduler from ever becoming an import cycle.
    from .scheduler import run_all_cycles

    rows = db.rpc("claim_run_requests", {"p_limit": 1}) or []
    if isinstance(rows, dict):  # defensive: some clients unwrap single rows
        rows = [rows]
    if not rows:
        return None
    request_id = str(rows[0].get("id") or "")
    if not request_id:
        return None
    log.info("run request %s claimed - running full pipeline pass", request_id)
    try:
        summary = run_all_cycles(settings, db)
    except Exception as exc:  # noqa: BLE001 - surface the failure on the request row
        log.exception("run request %s failed", request_id)
        db.rpc(
            "finish_run_request",
            {"p_id": request_id, "p_status": "error", "p_error": str(exc)[:500]},
        )
        return None
    db.rpc(
        "finish_run_request",
        {"p_id": request_id, "p_status": "done", "p_summary": summary},
    )
    return summary
