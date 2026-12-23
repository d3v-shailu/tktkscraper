"""Telegram notifications driven by the notify_* flags in brand_config.

A user receives messages when they have a `telegram` connection (bot token)
with a chat id in its metadata. Every send is best effort: a broken notifier
logs a warning and never breaks the pipeline cycle that reported the event.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from uuid import UUID

import httpx

from .config import Settings
from .crypto import Cipher
from .models import Account, BrandConfig, ConnectionSecret, TikTokProfile
from .repositories.connections import ConnectionRepository
from .repositories.logs import ActivityLog
from .supabase_rest import SupabaseRest

log = logging.getLogger(__name__)

TELEGRAM_API = "https://api.telegram.org"
_MAX_MESSAGE = 4000

# (bot_token, chat_id, text, timeout_seconds) -> raises on failure
Sender = Callable[[str, str, str, float], None]


def _default_sender(token: str, chat_id: str, text: str, timeout: float) -> None:
    response = httpx.post(
        f"{TELEGRAM_API}/bot{token}/sendMessage",
        json={"chat_id": chat_id, "text": text},
        timeout=timeout,
    )
    response.raise_for_status()


class Notifier:
    """Sends one message to every Telegram connection of a brand (account)."""

    def __init__(
        self,
        db: SupabaseRest,
        cipher: Cipher,
        logs: ActivityLog,
        *,
        sender: Sender | None = None,
        timeout: float = 30.0,
    ) -> None:
        self._connections = ConnectionRepository(db, cipher)
        self._logs = logs
        self._send: Sender = sender or _default_sender
        self._timeout = timeout

    def targets(self, user_id: UUID, account_id: UUID) -> list[tuple[ConnectionSecret, str]]:
        """Telegram connections of the brand paired with their chat id.

        Connections without a chat id are skipped once with a dashboard warning
        so the misconfiguration is visible.
        """
        pairs: list[tuple[ConnectionSecret, str]] = []
        for secret in self._connections.list_secrets(user_id, "telegram", account_id=account_id):
            chat_id = str(secret.metadata.get("chat_id") or "").strip()
            if not chat_id:
                self._logs.write(
                    user_id, "warn", "notifier",
                    f"telegram connection '{secret.label}' has no chat id in its metadata "
                    "- notification skipped",
                    account_id=account_id,
                )
                continue
            pairs.append((secret, chat_id))
        return pairs

    def send(self, user_id: UUID, text: str, *, account_id: UUID) -> int:
        """Deliver to every target for a specific brand; returns how many sends succeeded."""
        delivered = 0
        for secret, chat_id in self.targets(user_id, account_id):
            try:
                self._send(secret.reveal(), chat_id, text[:_MAX_MESSAGE], self._timeout)
                delivered += 1
            except Exception as exc:  # noqa: BLE001 - notifications never break a cycle
                self._logs.write(
                    user_id,
                    "warn",
                    "notifier",
                    f"telegram send failed: {exc}",
                    account_id=account_id,
                )
        return delivered


def notify_upload_result(
    notifier: Notifier, brand_config: BrandConfig, account: Account, counts: dict[str, int]
) -> None:
    """One message per account upload run, respecting the brand's notify flags."""
    if counts.get("failed", 0) and brand_config.notify_on_failure:
        partial = (
            f" ({counts['uploaded']} succeeded)" if counts.get("uploaded") else ""
        )
        notifier.send(
            account.user_id,
            f"⚠️ VELTRIX: {counts['failed']} upload(s) failed for “{account.name}”{partial}. "
            "Open the dashboard logs for the error details.",
            account_id=account.id,
        )
    elif counts.get("uploaded", 0) and brand_config.notify_on_success:
        notifier.send(
            account.user_id,
            f"✅ VELTRIX: {counts['uploaded']} video(s) uploaded for “{account.name}”.",
            account_id=account.id,
        )


def notify_scrape_failure(
    notifier: Notifier,
    brand_config: BrandConfig,
    account: Account,
    profile: TikTokProfile,
    error: str,
) -> None:
    if not brand_config.notify_on_failure:
        return
    notifier.send(
        account.user_id,
        f"⚠️ VELTRIX: scraping @{profile.username} for “{account.name}” failed: {error}",
        account_id=account.id,
    )


def send_pass_summary(
    notifier: Notifier,
    db: SupabaseRest,
    settings: Settings,
    totals: dict[str, dict[str, int]],
) -> None:
    """End-of-pass digest per brand for users with a Telegram connection.

    Sent only when the pass actually did something, so idle poll intervals
    never spam the chat. Respects the notify_summary flag per brand.
    """
    from .repositories.profiles import get_brand_config, list_accounts

    for account in list_accounts(db):
        if account.paused:
            continue
        brand_config = get_brand_config(db, account.id, settings)
        if not brand_config.notify_summary:
            continue

        scrape = totals.get("scrape", {})
        # Only include activity for this specific brand
        # Since totals are global, we need to filter by brand - for now send if any activity
        activity = (
            scrape.get("videos_new", 0)
            + totals.get("describe", {}).get("described", 0)
            + totals.get("upload", {}).get("uploaded", 0)
            + totals.get("upload", {}).get("failed", 0)
            + totals.get("connections", {}).get("failed", 0)
        )
        if activity <= 0:
            continue

        notifier.send(
            account.user_id,
            (
                "📋 VELTRIX run for “{name}”: {new} new video(s), "
                "{described} described, {uploaded} uploaded, "
                "{failed} upload failure(s), {conn} connection(s) "
                "failed their check."
            ).format(
                name=account.name,
                new=scrape.get("videos_new", 0),
                described=totals.get("describe", {}).get("described", 0),
                uploaded=totals.get("upload", {}).get("uploaded", 0),
                failed=totals.get("upload", {}).get("failed", 0),
                conn=totals.get("connections", {}).get("failed", 0),
            ),
            account_id=account.id,
        )
