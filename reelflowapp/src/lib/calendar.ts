/** Publishing history grouped by day — powers the Calendar tab.
 *
 *  Only real rows from `video_platform_status` are used: `uploaded_at` for
 *  successful publishes and `updated_at` for failures. The schema has no
 *  future-scheduling column (each brand's posting times are the schedule), so
 *  the calendar never invents upcoming entries. */

import { readError } from "./config";
import { isLiveMode, supabase } from "./supabase";

export interface DayBucket {
  /** Local YYYY-MM-DD key. */
  day: string;
  published: number;
  failed: number;
  platforms: Record<string, number>;
  /** Present so callers can resolve either bucket shape. */
  dayKeys?: string[];
}

function dayKey(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export async function getPublishingHistory(days = 120): Promise<DayBucket[]> {
  if (!isLiveMode) return [];

  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await supabase!
    .from("video_platform_status")
    .select("platform,status,uploaded_at,updated_at")
    .gte("updated_at", cutoff)
    .limit(2000);
  if (error) throw new Error(readError(error, "Could not load publishing history."));

  const buckets = new Map<string, DayBucket>();
  for (const row of (data ?? []) as {
    platform: string;
    status: string;
    uploaded_at: string | null;
    updated_at: string | null;
  }[]) {
    const publishedKey = row.status === "uploaded" ? dayKey(row.uploaded_at) : null;
    const failedKey = row.status === "failed" ? dayKey(row.updated_at) : null;
    const key = publishedKey ?? failedKey;
    if (!key) continue;

    const bucket =
      buckets.get(key) ?? { day: key, published: 0, failed: 0, platforms: {} as Record<string, number> };
    if (publishedKey) {
      bucket.published += 1;
      bucket.platforms[row.platform] = (bucket.platforms[row.platform] ?? 0) + 1;
    } else if (failedKey) {
      bucket.failed += 1;
    }
    buckets.set(key, bucket);
  }

  return [...buckets.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}
