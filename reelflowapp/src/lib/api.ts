/** Data layer for the ReelFlow mobile companion.
 *  - live mode: talks straight to the project's Supabase under the signed-in
 *    user's JWT — every query is scoped by row-level security.
 *  - demo mode: bundled sample data so the app is fully explorable without
 *    a backend. Clearly labelled in the UI. */

import { isLiveMode, supabase } from "./supabase";

export interface QueueItem {
  id: string;
  title: string | null;
  video_url: string | null;
  queue_rank: number;
  created_at: string;
  youtube: string | null;
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
  fully_done: boolean;
}

export interface Brand {
  id: string;
  name: string;
  timezone: string;
  videos_per_day: number;
  posting_times: string[];
  enabled_platforms: string[];
  queue_mode: string;
  paused: boolean;
}

export interface WorkerStatus {
  seenSeconds: number | null;
  schemaVersion: string | null;
}

export interface Overview {
  queued: number;
  uploadedToday: number;
  uploadedAllTime: number;
  failed: number;
  successRate: number | null;
  brands: number;
  paused: number;
}

/* ------------------------------------------------------------------ demo -- */

const DAY_MS = 86_400_000;
const now = Date.now();

const DEMO_BRANDS: Brand[] = [
  {
    id: "a1", name: "Street Food India", timezone: "Asia/Kolkata", videos_per_day: 2,
    posting_times: ["00:00", "12:00"], enabled_platforms: ["youtube", "instagram"], queue_mode: "newest_first", paused: false,
  },
  {
    id: "a2", name: "Fitness Shorts", timezone: "America/New_York", videos_per_day: 3,
    posting_times: ["00:00", "08:00", "16:00"], enabled_platforms: ["youtube", "facebook", "instagram"], queue_mode: "oldest_first", paused: false,
  },
  {
    id: "a3", name: "Tech Unboxed", timezone: "UTC", videos_per_day: 1,
    posting_times: [], enabled_platforms: ["youtube"], queue_mode: "newest_first", paused: true,
  },
];

const DEMO_QUEUE: QueueItem[] = [
  ["morning routine that rewired my focus", "uploaded", true],
  ["3 camera tricks every creator steals", "queued", false],
  ["why your edits feel slow (fix in 10s)", "uploading", false],
  ["the posting schedule nobody talks about", "queued", false],
  ["5 b-roll ideas you can film today", "failed", false],
  ["how i edit 10x faster", "queued", false],
  ["this lens changed my videos", "queued", false],
].map(([title, youtube, done], i) => ({
  id: `q${i}`,
  title: title as string,
  video_url: "https://example.com/v.mp4",
  queue_rank: 1024 + i * 512,
  created_at: new Date(now - (i + 1) * 3 * 3_600_000).toISOString(),
  youtube: youtube as string,
  instagram: i % 2 === 0 ? (youtube as string) : "pending",
  facebook: i % 3 === 0 ? (youtube as string) : "pending",
  tiktok: null,
  fully_done: done as boolean,
}));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------- live mode -- */

async function liveOverview(): Promise<Overview> {
  const db = supabase!;
  const [{ data: accounts }, { data: videos }, { data: status }] = await Promise.all([
    db.from("accounts").select("id,paused"),
    db.from("videos").select("id,created_at"),
    db.from("video_platform_status").select("video_id,status,uploaded_at"),
  ]);
  const accs = accounts ?? [];
  const vids = videos ?? [];
  const sts = (status ?? []) as { video_id: string; status: string; uploaded_at: string | null }[];
  const dayAgo = new Date(Date.now() - DAY_MS).toISOString();
  const uploadedAll = sts.filter((r) => r.status === "uploaded").length;
  const uploadedToday = sts.filter((r) => r.status === "uploaded" && r.uploaded_at && r.uploaded_at > dayAgo).length;
  const failed = sts.filter((r) => r.status === "failed").length;
  const finished = sts.filter((r) => r.status === "uploaded" || r.status === "skipped").length;
  return {
    queued: vids.length - new Set(sts.filter((r) => r.status === "uploaded" || r.status === "uploading").map((r) => r.video_id)).size,
    uploadedToday,
    uploadedAllTime: uploadedAll,
    failed,
    successRate: sts.length > 0 ? uploadedAll / sts.length : null,
    brands: accs.length,
    paused: accs.filter((a) => a.paused).length,
  };
}

async function liveQueue(): Promise<QueueItem[]> {
  const { data, error } = await supabase!
    .from("queue_view")
    .select("id,title,video_url,queue_rank,created_at,youtube,instagram,facebook,tiktok,fully_done")
    .order("queue_rank");
  if (error) throw new Error(error.message);
  return (data ?? []) as QueueItem[];
}

async function liveBrands(): Promise<Brand[]> {
  const { data, error } = await supabase!
    .from("accounts")
    .select("id,name,timezone,videos_per_day,posting_times,enabled_platforms,queue_mode,paused")
    .order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as Brand[];
}

/* --------------------------------------------------------------- public -- */

export const demoSession = { active: false, email: "" };

export async function getSessionEmail(): Promise<string | null> {
  if (!isLiveMode) return demoSession.active ? demoSession.email : null;
  const { data } = await supabase!.auth.getSession();
  return data.session?.user?.email ?? null;
}

export async function signIn(email: string, password: string) {
  if (!isLiveMode) {
    await sleep(600);
    demoSession.active = true;
    demoSession.email = email;
    return;
  }
  const { error } = await supabase!.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

export async function signUp(email: string, password: string) {
  if (!isLiveMode) {
    await sleep(600);
    demoSession.active = true;
    demoSession.email = email;
    return { needsConfirm: false };
  }
  const { data, error } = await supabase!.auth.signUp({ email, password });
  if (error) throw new Error(error.message);
  return { needsConfirm: !data.session };
}

export async function signOut() {
  if (!isLiveMode) {
    demoSession.active = false;
    demoSession.email = "";
    return;
  }
  await supabase!.auth.signOut();
}

export function getOverview(): Promise<Overview> {
  if (!isLiveMode) {
    return sleep(400).then(() => ({
      queued: DEMO_QUEUE.filter((q) => !q.fully_done).length,
      uploadedToday: 3,
      uploadedAllTime: 147,
      failed: 1,
      successRate: 0.96,
      brands: DEMO_BRANDS.length,
      paused: DEMO_BRANDS.filter((b) => b.paused).length,
    }));
  }
  return liveOverview();
}

export function getQueue(): Promise<QueueItem[]> {
  if (!isLiveMode) return sleep(350).then(() => [...DEMO_QUEUE]);
  return liveQueue();
}

export function getBrands(): Promise<Brand[]> {
  if (!isLiveMode) return sleep(300).then(() => DEMO_BRANDS.map((b) => ({ ...b })));
  return liveBrands();
}

export async function toggleBrandPaused(brand: Brand): Promise<Brand> {
  const paused = !brand.paused;
  if (!isLiveMode) {
    await sleep(250);
    brand.paused = paused;
    return { ...brand, paused };
  }
  const { error } = await supabase!.from("accounts").update({ paused }).eq("id", brand.id);
  if (error) throw new Error(error.message);
  return { ...brand, paused };
}

export async function getWorkerStatus(): Promise<WorkerStatus> {
  if (!isLiveMode) {
    return sleep(200).then(() => ({ seenSeconds: 124, schemaVersion: "7" }));
  }
  const { data, error } = await supabase!.rpc("public_status");
  if (error) return { seenSeconds: null, schemaVersion: null };
  const row = (data as { worker_seen_seconds: number | null; schema_version: string }[] | null)?.[0];
  return { seenSeconds: row?.worker_seen_seconds ?? null, schemaVersion: row?.schema_version ?? null };
}

export { isLiveMode };
