/** Bundled sample data for demo mode (no Supabase env configured).
 *
 *  Kept in its own module so the live services and the demo fallbacks never
 *  import each other — avoids cycles and keeps the demo data obviously fake. */

export interface DemoBrand {
  id: string;
  name: string;
  timezone: string;
  videos_per_day: number;
  posting_times: string[];
  enabled_platforms: string[];
  queue_mode: string;
  paused: boolean;
}

export interface DemoQueueItem {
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

const DAY_MS = 86_400_000;
const NOW = Date.now();

export const DEMO_BRANDS: DemoBrand[] = [
  {
    id: "a1",
    name: "Street Food India",
    timezone: "Asia/Kolkata",
    videos_per_day: 2,
    posting_times: ["09:00", "19:30"],
    enabled_platforms: ["youtube", "instagram"],
    queue_mode: "newest_first",
    paused: false,
  },
  {
    id: "a2",
    name: "Fitness Shorts",
    timezone: "America/New_York",
    videos_per_day: 3,
    posting_times: ["08:00", "13:00", "19:00"],
    enabled_platforms: ["youtube", "facebook", "instagram"],
    queue_mode: "oldest_first",
    paused: false,
  },
  {
    id: "a3",
    name: "Tech Unboxed",
    timezone: "UTC",
    videos_per_day: 1,
    posting_times: ["18:00"],
    enabled_platforms: ["youtube"],
    queue_mode: "newest_first",
    paused: true,
  },
];

const rows: [string, string, boolean][] = [
  ["morning routine that rewired my focus", "uploaded", true],
  ["3 camera tricks every creator steals", "queued", false],
  ["why your edits feel slow (fix in 10s)", "uploading", false],
  ["the posting schedule nobody talks about", "queued", false],
  ["5 b-roll ideas you can film today", "failed", false],
  ["how i edit 10x faster", "queued", false],
  ["this lens changed my videos", "queued", false],
];

export const DEMO_QUEUE: DemoQueueItem[] = rows.map(([title, youtube, done], i) => ({
  id: `q${i}`,
  title,
  video_url: "https://example.com/v.mp4",
  queue_rank: 1024 + i * 512,
  created_at: new Date(NOW - (i + 1) * 3 * 3_600_000).toISOString(),
  youtube,
  instagram: i % 2 === 0 ? youtube : "pending",
  facebook: i % 3 === 0 ? youtube : "pending",
  tiktok: null,
  fully_done: done,
}));

export const demoSession = { active: false, email: "" };

export const DAY_MS_VALUE = DAY_MS;

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
