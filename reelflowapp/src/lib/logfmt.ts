/** Human-readable formatting for activity log rows.
 *
 *  The activity table stores raw worker messages (they often contain job UUIDs
 *  and provider details). The timeline shows a short human title plus a
 *  sanitised one-line detail; full technical text is only revealed in the
 *  detail sheet, with secrets redacted. */

import type { LogEntry } from "./account";

export type LogEntryGroup = "Today" | "Yesterday" | "Earlier";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const SECRETS =
  /(apify_api_[A-Za-z0-9_-]+|sk-or-[A-Za-z0-9_-]+|sk-[A-Za-z0-9_-]+|nvapi-[A-Za-z0-9_-]+|Bearer\s+[A-Za-z0-9._-]+)/gi;

/** Shorten a UUID to an 8-character hint so lists stay readable but events
 *  remain distinguishable. */
export function shortenIds(text: string): string {
  return text.replace(UUID, (m) => `${m.slice(0, 8)}…`);
}

export function redactSecrets(text: string): string {
  return text.replace(SECRETS, "[redacted]");
}

export function shortId(id: string | null | undefined): string | null {
  if (!id) return null;
  return `${id.slice(0, 8)}…`;
}

interface Rule {
  test: (log: LogEntry) => boolean;
  title: string;
}

const RULES: Rule[] = [
  { test: (l) => l.source === "ai" && l.level === "error", title: "AI generation failed" },
  { test: (l) => l.source === "ai", title: "Metadata generated" },
  { test: (l) => l.source === "uploader" && l.level === "error", title: "Upload failed" },
  { test: (l) => l.source === "uploader" && l.level === "warning", title: "Upload retrying" },
  { test: (l) => l.source === "uploader", title: "Upload completed" },
  { test: (l) => l.source === "scraper" && l.level === "error", title: "Scrape failed" },
  { test: (l) => l.source === "scraper" && l.level === "warning", title: "Scraper warning" },
  { test: (l) => l.source === "scraper", title: "Scrape completed" },
  { test: (l) => l.source === "notifier", title: "Notification sent" },
  { test: (l) => l.source === "web", title: "Dashboard action" },
  { test: (l) => l.source === "system", title: "System event" },
];

export function eventTitle(log: LogEntry): string {
  const rule = RULES.find((r) => r.test(log));
  return rule?.title ?? "Automation event";
}

/** One-line human detail: raw message with ids shortened and secrets redacted. */
export function eventDetail(log: LogEntry): string {
  const text = redactSecrets(log.message);
  const single = text.replace(/\s+/g, " ").trim();
  return single.length > 140 ? `${single.slice(0, 140)}…` : shortenIds(single);
}

/** Full technical text for the detail sheet: secrets redacted, ids kept. */
export function eventTechnical(log: LogEntry): string {
  return redactSecrets(log.message);
}

export function groupLabel(iso: string): LogEntryGroup {
  const d = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = d.getTime();
  if (time >= startOfToday) return "Today";
  if (time >= startOfToday - 86_400_000) return "Yesterday";
  return "Earlier";
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
