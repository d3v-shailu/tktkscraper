/** Video queue service — the mobile mirror of the dashboard queue.
 *
 *  Live mode reads `public.queue_view` (security_invoker, RLS-scoped) and can
 *  edit captions and delete videos, because the database grants exactly
 *  `update (title, description)` and `delete` on `public.videos` to
 *  authenticated users. Per-platform status rows are read-only to the client:
 *  toggling platforms and retrying failed uploads needs the service role, so
 *  those actions live in the web dashboard. */

import { getQueue } from "./api";
import { assertWritable, readError } from "./config";
import { isLiveMode, supabase } from "./supabase";

export const PLATFORMS = ["youtube", "instagram", "facebook", "tiktok"] as const;
export type Platform = (typeof PLATFORMS)[number];

/** Compact, list-friendly view row. */
export interface QueueVideo {
  id: string;
  title: string | null;
  description: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  queue_rank: number;
  created_at: string;
  youtube: string | null;
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
  fully_done: boolean;
}

export interface PlatformState {
  platform: Platform;
  status: string;
  attempts: number;
  last_error: string | null;
  external_url: string | null;
  uploaded_at: string | null;
}

export interface VideoDetail extends QueueVideo {
  platforms: PlatformState[];
}

export type QueueFilter = "all" | "waiting" | "published" | "failed";

export const FILTERS: { id: QueueFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "waiting", label: "Waiting" },
  { id: "published", label: "Published" },
  { id: "failed", label: "Failed" },
];

export const PAGE_SIZE = 20;

const COLS =
  "id,title,video_url,queue_rank,created_at,youtube,instagram,facebook,tiktok,fully_done";
/** 0015 adds the cover image; read it when the migration is applied. */
const COLS_WITH_THUMB = COLS.replace("id,", "id,thumbnail_url,");

export function platformStatus(video: QueueVideo, platform: Platform): string | null {
  return video[platform];
}

export function isFailed(video: QueueVideo): boolean {
  return PLATFORMS.some((p) => video[p] === "failed");
}

/* ------------------------------------------------------------- live mode -- */

type Query = {
  filter?: QueueFilter;
  search?: string;
  from?: number;
  to?: number;
};

async function liveList(cols: string, opts: Query): Promise<QueueVideo[]> {
  let q = supabase!
    .from("queue_view")
    .select(cols)
    .order("queue_rank", { ascending: true })
    .range(opts.from ?? 0, opts.to ?? (opts.from ?? 0) + PAGE_SIZE - 1);

  if (opts.filter === "waiting") q = q.eq("fully_done", false);
  if (opts.filter === "published") q = q.eq("fully_done", true);
  if (opts.filter === "failed") {
    q = q.or(
      "youtube.eq.failed,instagram.eq.failed,facebook.eq.failed,tiktok.eq.failed",
    );
  }
  const term = opts.search?.trim();
  if (term) q = q.ilike("title", `%${term.replace(/[%_]/g, "")}%`);

  const { data, error } = await q;
  if (error) throw new Error(readError(error, "Could not load the queue."));
  return (data ?? []) as unknown as QueueVideo[];
}

export async function listVideos(opts: Query = {}): Promise<QueueVideo[]> {
  if (!isLiveMode) {
    const rows = await getQueue();
    const base: QueueVideo[] = rows.map((r) => ({
      ...r,
      description: null,
      thumbnail_url: null,
    }));
    const filtered = base.filter((r) => {
      if (opts.filter === "waiting" && r.fully_done) return false;
      if (opts.filter === "published" && !r.fully_done) return false;
      if (opts.filter === "failed" && !isFailed(r)) return false;
      const term = opts.search?.trim().toLowerCase();
      if (term && !(r.title ?? "").toLowerCase().includes(term)) return false;
      return true;
    });
    const from = opts.from ?? 0;
    return filtered.slice(from, from + PAGE_SIZE);
  }

  try {
    return await liveList(COLS_WITH_THUMB, opts);
  } catch {
    return liveList(COLS, opts).then((rows) =>
      rows.map((r) => ({ ...r, thumbnail_url: null })),
    );
  }
}

export async function getVideo(id: string): Promise<VideoDetail> {
  if (!isLiveMode) {
    const rows = (await listVideos({ from: 0, to: 500 })).filter((r) => r.id === id);
    if (!rows.length) throw new Error("That video is not in the demo queue.");
    const row = rows[0];
    return {
      ...row,
      platforms: PLATFORMS.map((platform) => ({
        platform,
        status: row[platform] ?? "pending",
        attempts: 0,
        last_error: null,
        external_url: null,
        uploaded_at: null,
      })),
    };
  }

  const db = supabase!;
  const { data, error } = await db
    .from("videos")
    .select("id,title,description,video_url,thumbnail_url,queue_rank,created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(readError(error, "Could not load this video."));
  if (!data) throw new Error("This video no longer exists.");

  const { data: statuses } = await db
    .from("video_platform_status")
    .select("platform,status,attempts,last_error,external_url,uploaded_at")
    .eq("video_id", id);

  const rows = (statuses ?? []) as PlatformState[];
  const byPlatform = new Map(rows.map((r) => [r.platform, r]));
  const platforms: PlatformState[] = PLATFORMS.map(
    (platform) =>
      byPlatform.get(platform) ?? {
        platform,
        status: "pending",
        attempts: 0,
        last_error: null,
        external_url: null,
        uploaded_at: null,
      },
  );

  const video = data as unknown as QueueVideo;
  return {
    ...video,
    thumbnail_url: video.thumbnail_url ?? null,
    youtube: byPlatform.get("youtube")?.status ?? null,
    instagram: byPlatform.get("instagram")?.status ?? null,
    facebook: byPlatform.get("facebook")?.status ?? null,
    tiktok: byPlatform.get("tiktok")?.status ?? null,
    fully_done: platforms.every(
      (p) => p.status === "uploaded" || p.status === "skipped",
    ),
    platforms,
  };
}

export async function saveCaption(
  id: string,
  title: string,
  description: string,
): Promise<void> {
  assertWritable(isLiveMode);
  const { error } = await supabase!
    .from("videos")
    .update({ title: title.trim() || null, description: description.trim() || null })
    .eq("id", id);
  if (error) throw new Error(readError(error, "Could not save the caption."));
}

export async function deleteVideo(id: string): Promise<void> {
  assertWritable(isLiveMode);
  const { error } = await supabase!.from("videos").delete().eq("id", id);
  if (error) throw new Error(readError(error, "Could not delete this video."));
}
