/** Account-scoped services: automation settings, platform connections,
 *  activity log and "run now" requests.
 *
 *  All of these are readable by the signed-in user through RLS. Writes are
 *  limited to `user_settings` (the database grants select+update) and inserting
 *  a `run_requests` row; connection secrets and OAuth flows stay in the web
 *  dashboard, which holds the service role. */

import { assertWritable, readError, WEB_APP_URL } from "./config";
import { isLiveMode, supabase } from "./supabase";

export interface UserSettings {
  ai_provider: "openrouter" | "nvidia";
  ai_primary_model: string | null;
  ai_fallback_model: string | null;
  ai_requests_per_minute: number;
  apify_actor_id: string;
  scrape_interval_hours: number;
  timezone: string;
  notify_on_success: boolean;
  notify_on_failure: boolean;
  notify_summary: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  ai_provider: "openrouter",
  ai_primary_model: null,
  ai_fallback_model: null,
  ai_requests_per_minute: 20,
  apify_actor_id: "clockworks~tiktok-scraper",
  scrape_interval_hours: 24,
  timezone: "UTC",
  notify_on_success: true,
  notify_on_failure: true,
  notify_summary: true,
};

export interface Connection {
  id: string;
  kind: string;
  label: string | null;
  status: string;
  status_message: string | null;
  expires_at: string | null;
  last_checked_at: string | null;
  account_id: string | null;
}

export interface LogEntry {
  id: number;
  level: "debug" | "info" | "warning" | "error";
  source: string;
  message: string;
  created_at: string;
}

export const LOG_SOURCES = ["scraper", "uploader", "ai", "notifier", "system", "web"] as const;

/* ------------------------------------------------------------ settings --- */

export async function getSettings(): Promise<UserSettings> {
  if (!isLiveMode) return { ...DEFAULT_SETTINGS };
  const { data, error } = await supabase!
    .from("user_settings")
    .select(
      "ai_provider,ai_primary_model,ai_fallback_model,ai_requests_per_minute,apify_actor_id,scrape_interval_hours,timezone,notify_on_success,notify_on_failure,notify_summary",
    )
    .maybeSingle();
  if (error) throw new Error(readError(error, "Could not load your settings."));
  return { ...DEFAULT_SETTINGS, ...(data as Partial<UserSettings> | null) };
}

export async function saveSettings(patch: Partial<UserSettings>): Promise<void> {
  assertWritable(isLiveMode);
  const { data: session } = await supabase!.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) throw new Error("Your session expired — sign in again.");
  const { error } = await supabase!
    .from("user_settings")
    .upsert({ user_id: userId, ...patch }, { onConflict: "user_id" });
  if (error) throw new Error(readError(error, "Could not save your settings."));
}

/* --------------------------------------------------------- connections --- */

export async function getConnections(): Promise<Connection[]> {
  if (!isLiveMode) return [];
  const { data, error } = await supabase!
    .from("connections")
    .select("id,kind,label,status,status_message,expires_at,last_checked_at,account_id")
    .order("kind");
  if (error) throw new Error(readError(error, "Could not load your connections."));
  return (data ?? []) as Connection[];
}

/* ------------------------------------------------------------ activity --- */

export interface LogQuery {
  level?: LogEntry["level"] | "all";
  search?: string;
  from?: number;
  to?: number;
}

export async function listLogs(query: LogQuery = {}): Promise<LogEntry[]> {
  if (!isLiveMode) return [];
  const from = query.from ?? 0;
  const to = query.to ?? from + 29;
  let q = supabase!
    .from("activity_logs")
    .select("id,level,source,message,created_at")
    .order("created_at", { ascending: false })
    .range(from, to);
  if (query.level && query.level !== "all") q = q.eq("level", query.level);
  const term = query.search?.trim();
  if (term) q = q.ilike("message", `%${term.replace(/[%_]/g, "")}%`);
  const { data, error } = await q;
  if (error) throw new Error(readError(error, "Could not load the activity log."));
  return (data ?? []) as LogEntry[];
}

/* ------------------------------------------------------------ run now ---- */

export async function requestRun(): Promise<void> {
  assertWritable(isLiveMode);
  const { data: session } = await supabase!.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) throw new Error("Your session expired — sign in again.");
  const { error } = await supabase!
    .from("run_requests")
    .insert({ requested_by: userId });
  if (error) throw new Error(readError(error, "Could not request a run."));
}

/* ------------------------------------------------------------ password --- */

export async function sendPasswordReset(email: string): Promise<void> {
  assertWritable(isLiveMode);
  const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${WEB_APP_URL}/login`,
  });
  if (error) throw new Error(readError(error, "Could not send the reset email."));
}
