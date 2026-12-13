/** Video queue service — the mobile mirror of the dashboard queue.
 *
 *  Live mode reads `public.queue_view` (security_invoker, RLS-scoped) and can
 *  edit captions and delete videos, because the database grants exactly
 *  `update (title, description)` and `delete` on `public.videos` to
 *  authenticated users. Per-platform status rows are read-only to the client:
 *  toggling platforms and retrying failed uploads needs the service role, so
 *  those actions live in the web dashboard.
 *
 *  Schema tolerance: projects migrate independently, so `queue_view` may or may
 *  not expose `thumbnail_url` (migration 0015) and `tiktok` (migration 0006).
 *  We probe the column sets once and reuse whichever the server accepts instead
 *  of failing the whole screen with "column does not exist". */

import { DEMO_QUEUE } from "./demo";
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

/** Column sets from newest to oldest schema, first match wins. */
const COLUMN_SETS: { cols: string; thumb: boolean; tiktok: boolean }[] = [
  {
    cols: "id,thumbnail_url,title,description,video_url,queue_rank,created_at,youtube,instagram,facebook,tiktok,fully_done",
    thumb: true,
    tiktok: true,
  },
  {
    cols: "id,thumbnail_url,title,description,video_url,queue_rank,created_at,youtube,instagram,facebook,fully_done",
    thumb: true,
    tiktok: false,
  },
  {
    cols: "id,title,description,video_url,queue_rank,created_at,youtube,instagram,facebook,tiktok,fully_done",
    thumb: false,
    tiktok: true,
  },
  {
    cols: "id,title,description,video_url,queue_rank,created_at,youtube,instagram,facebook,fully_done",
    thumb: false,
    tiktok: false,
  },
];

let activeSet: number | null = null;

export function platformStatus(video: QueueVideo, platform: Platform): string | null {
  return video[platform];
}

export function isFailed(video: {
  [K in Platform]?: string | null;
} | QueueVideo): boolean {
  return PLATFORMS.some((p) => video[p] === "failed");
}

type Query = {
  filter?: QueueFilter;
  search?: string;
  from?: number;
  to?: number;
};

async function liveList(setIndex: number, opts: Query): Promise<QueueVideo[]> {
  const spec = COLUMN_SETS[setIndex];
  let q = supabase!
    .from("queue_view")
    .select(spec.cols)
    .order("queue_rank", { ascending: true })
    .range(opts.from ?? 0, opts.to ?? (opts.from ?? 0) + PAGE_SIZE - 1);

  if (opts.filter === "waiting") q = q.eq("fully_done", false);
  if (opts.filter === "published") q = q.eq("fully_done", true);
  if (opts.filter === "failed") {
    // Older schemas have no tiktok column — filter only the columns we selected,
    // otherwise PostgREST rejects the whole request.
    const parts = ["youtube.eq.failed", "instagram.eq.failed", "facebook.eq.failed"];
    if (spec.tiktok) parts.push("tiktok.eq.failed");
    q = q.or(parts.join(","));
  }
  const term = opts.search?.trim();
  if (term) q = q.ilike("title", `%${term.replace(/[%_]/g, "")}%`);

  const { data, error } = await q;
  if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());

  return (data ?? []).map((row) => {
    const r = row as unknown as Partial<QueueVideo>;
    return {
      id: r.id ?? "",
      title: r.title ?? null,
      description: r.description ?? null,
      video_url: r.video_url ?? null,
      thumbnail_url: spec.thumb ? r.thumbnail_url ?? null : null,
      queue_rank: r.queue_rank ?? 0,
      created_at: r.created_at ?? "",
      youtube: r.youtube ?? null,
      instagram: r.instagram ?? null,
      facebook: r.facebook ?? null,
      tiktok: spec.tiktok ? r.tiktok ?? null : null,
      fully_done: Boolean(r.fully_done),
    };
  });
}

function isMissingColumn(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /42703|PGRST204|does not exist|Could not find the .* column/i.test(message);
}

export async function listVideos(opts: Query = {}): Promise<QueueVideo[]> {
  if (!isLiveMode) {
    const base: QueueVideo[] = DEMO_QUEUE.map((r) => ({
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

  // Already-known working column set: use it directly.
  if (activeSet !== null) {
    try {
      return await liveList(activeSet, opts);
    } catch (err) {
      if (!isMissingColumn(err)) throw new Error(readError({ message: String(err) }, "Could not load the queue."));
      activeSet = null;
    }
  }

  let lastError: unknown = null;
  for (let i = 0; i < COLUMN_SETS.length; i += 1) {
    try {
      const rows = await liveList(i, opts);
      activeSet = i;
      return rows;
    } catch (err) {
      lastError = err;
      if (!isMissingColumn(err)) break;
    }
  }
  throw new Error(
    readError(
      { message: lastError instanceof Error ? lastError.message : String(lastError) },
      "Could not load the queue.",
    ),
  );
}

export async function getVideo(id: string): Promise<VideoDetail> {
  if (!isLiveMode) {
    const rows = await listVideos({ from: 0, to: 500 });
    const row = rows.find((r) => r.id === id);
    if (!row) throw new Error("That video is not in the demo queue.");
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
  const baseCols = "id,title,description,video_url,queue_rank,created_at";
  let data: Record<string, unknown> | null = null;
  let error: { message: string; code?: string } | null = null;

  const withThumb = await db
    .from("videos")
    .select(`${baseCols},thumbnail_url`)
    .eq("id", id)
    .maybeSingle();
  if (withThumb.error) {
    const withoutThumb = await db.from("videos").select(baseCols).eq("id", id).maybeSingle();
    data = (withoutThumb.data as Record<string, unknown> | null) ?? null;
    error = withoutThumb.error;
  } else {
    data = (withThumb.data as Record<string, unknown> | null) ?? null;
    error = null;
  }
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

  return {
    id: String(data.id),
    title: (data.title as string | null) ?? null,
    description: (data.description as string | null) ?? null,
    video_url: (data.video_url as string | null) ?? null,
    thumbnail_url: (data.thumbnail_url as string | null) ?? null,
    queue_rank: Number(data.queue_rank ?? 0),
    created_at: String(data.created_at ?? ""),
    youtube: byPlatform.get("youtube")?.status ?? null,
    instagram: byPlatform.get("instagram")?.status ?? null,
    facebook: byPlatform.get("facebook")?.status ?? null,
    tiktok: byPlatform.get("tiktok")?.status ?? null,
    fully_done: platforms.every((p) => p.status === "uploaded" || p.status === "skipped"),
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
