import { NextResponse } from "next/server";
import { requireUser, serverError, unauthorized } from "@/lib/api";

export const dynamic = "force-dynamic";

interface VpsRow {
  platform: string;
  status: string;
  uploaded_at: string | null;
}

interface VideoRow {
  account_id: string;
  video_platform_status: VpsRow[] | null;
}

interface UploadRunRow {
  status: string;
  uploaded: number;
  failed: number;
  skipped: number;
  started_at: string;
}

export interface DailyUpload {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface PlatformSlice {
  platform: string;
  uploaded: number;
  pending: number;
  failed: number;
}

/** Overview stats + recent activity; `?account=<uuid>` scopes everything to one brand. */
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();

  const accountParam = new URL(request.url).searchParams.get("account")?.trim() || "";
  const uuidLike = /^[0-9a-f-]{36}$/i.test(accountParam) ? accountParam : null;
  if (accountParam && !uuidLike) {
    return NextResponse.json({ error: "invalid account id" }, { status: 400 });
  }

  const dayAgo = Date.now() - 24 * 3600 * 1000;
  const day14Start = new Date(Date.now() - 13 * 86_400_000);
  day14Start.setUTCHours(0, 0, 0, 0);

  // brand scoping needs this brand's video ids up front so every follow-up
  // query (metrics, daily uploads) can be filtered to them
  let scopedIds: string[] = [];
  if (uuidLike) {
    const { data: idRows, error: idErr } = await auth.db
      .from("videos")
      .select("id")
      .eq("account_id", uuidLike)
      .limit(2000);
    if (idErr) return serverError(idErr.message);
    scopedIds = (idRows ?? []).map((r) => r.id as string);
  }

  // engagement metrics: global window when unscoped, this brand's videos only
  // when scoped (so a big workspace can't crowd a brand out of the window)
  const metricsRes =
    uuidLike && scopedIds.length === 0
      ? { data: [], error: null as null }
      : await (() => {
          let q = auth.db.from("video_metrics").select("video_id,views,likes,comments,shares");
          if (uuidLike) q = q.in("video_id", scopedIds);
          return q.limit(2000);
        })();

  // runs and logs: take the newest rows of THIS brand when scoped (a global
  // limit-then-filter could show an empty panel for a quieter brand)
  let runsQuery = auth.db
    .from("upload_runs")
    .select("status,uploaded,failed,skipped,started_at,account_id")
    .order("started_at", { ascending: false });
  let logsQuery = auth.db
    .from("activity_logs")
    .select("id,level,source,message,context,account_id,created_at")
    .order("created_at", { ascending: false });
  if (uuidLike) {
    runsQuery = runsQuery.eq("account_id", uuidLike);
    logsQuery = logsQuery.eq("account_id", uuidLike);
  }

  const [accountsRes, videosRes, runsRes, logsRes, aiErrRes, connectionsRes, scrapedRes] =
    await Promise.all([
      auth.db.from("accounts").select("id,name,paused,timezone,videos_per_day,enabled_platforms,posting_times,queue_mode,logo_url,brand_image_url"),
      auth.db
        .from("videos")
        .select("account_id,video_platform_status(platform,status,uploaded_at)")
        .order("queue_rank", { ascending: true })
        .limit(500),
      runsQuery.limit(10),
      logsQuery.limit(12),
      auth.db
        .from("activity_logs")
        .select("id", { count: "exact", head: true })
        .eq("source", "ai")
        .eq("level", "error")
        .gte("created_at", new Date(dayAgo - 29 * 86_400_000).toISOString()),
      auth.db.from("connections").select("id,kind,label,status,status_message,account_id"),
      auth.db.from("videos").select("id", { count: "exact", head: true }),
    ]);

  // uploads in the last 14 days, straight from vps so the daily chart is
  // accurate even for videos older than the 500-row queue window; scoped to
  // the brand's video ids when viewing a single brand
  const recentUploadsRes =
    uuidLike && scopedIds.length === 0
      ? { data: [], error: null as null }
      : await (() => {
          let q = auth.db
            .from("video_platform_status")
            .select("platform,status,uploaded_at")
            .gte("uploaded_at", day14Start.toISOString());
          if (uuidLike) q = q.in("video_id", scopedIds);
          return q.limit(5000);
        })();

  const error =
    accountsRes.error || videosRes.error || runsRes.error || logsRes.error || aiErrRes.error ||
    connectionsRes.error || scrapedRes.error || recentUploadsRes.error;
  if (error) return serverError(error.message);

  const accounts = accountsRes.data ?? [];

  // brand scoping: verify the account belongs to this user (RLS already does,
  // but an explicit check gives a clean 404 instead of empty numbers)
  if (uuidLike && !accounts.some((a) => a.id === uuidLike)) {
    return NextResponse.json({ error: "brand not found" }, { status: 404 });
  }
  const inScope = (accountId: string | null | undefined) =>
    !uuidLike || accountId === uuidLike;

  // dead-man switch: when did a worker last heartbeat? (service-role table)
  const admin = await import("@/lib/supabase/admin").then((m) => m.supabaseAdmin());
  const { data: heartbeat } = await admin
    .from("worker_status")
    .select("heartbeat_at,version")
    .limit(1);
  const workerLastSeen = heartbeat?.[0]?.heartbeat_at ?? null;

  const videoRows = (videosRes.data ?? []) as VideoRow[];
  const scopedVideoRows = videoRows.filter((v) => inScope(v.account_id));

  // scoped mode: the query already filtered to this brand's video ids
  const metricRows = (metricsRes.data ?? []) as {
    video_id: string;
    views: number;
    likes: number;
    comments: number;
    shares: number;
  }[];
  const metrics = metricRows.reduce(
    (acc, m) => ({
      views: acc.views + Number(m.views || 0),
      likes: acc.likes + Number(m.likes || 0),
      comments: acc.comments + Number(m.comments || 0),
      shares: acc.shares + Number(m.shares || 0),
    }),
    { views: 0, likes: 0, comments: 0, shares: 0 },
  );

  const statuses = scopedVideoRows.flatMap((v) => v.video_platform_status ?? []);
  const byStatus: Record<string, number> = {};
  let uploadedToday = 0;
  for (const s of statuses) {
    byStatus[s.status] = (byStatus[s.status] ?? 0) + 1;
    if (s.status === "uploaded" && s.uploaded_at && Date.parse(s.uploaded_at) > dayAgo) {
      uploadedToday += 1;
    }
  }
  const done = statuses.filter((s) => s.status === "uploaded").length;
  const aiErrors = aiErrRes.count ?? 0;
  // Success rate is honest: AI generation failures count as pipeline failures.
  const attempted = done + statuses.filter((s) => s.status === "failed").length + aiErrors;

  // ---- daily uploads, last 14 days ------------------------------------------
  const daily: DailyUpload[] = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86_400_000);
    daily.push({ date: d.toISOString().slice(0, 10), count: 0 });
  }
  const byDate = new Map(daily.map((d) => [d.date, d]));
  for (const r of (recentUploadsRes.data ?? []) as VpsRow[]) {
    if (!r.uploaded_at || r.status !== "uploaded") continue;
    const key = r.uploaded_at.slice(0, 10);
    const bucket = byDate.get(key);
    if (bucket) bucket.count += 1;
  }

  // ---- per-platform breakdown (from the queue window) -----------------------
  const platformMap = new Map<string, PlatformSlice>();
  const sliceFor = (platform: string): PlatformSlice => {
    let slice = platformMap.get(platform);
    if (!slice) {
      slice = { platform, uploaded: 0, pending: 0, failed: 0 };
      platformMap.set(platform, slice);
    }
    return slice;
  };
  for (const s of statuses) {
    const slice = sliceFor(s.platform);
    if (s.status === "uploaded") slice.uploaded += 1;
    else if (s.status === "failed") slice.failed += 1;
    else slice.pending += 1;
  }

  // ---- per-brand stats (unscoped views only) --------------------------------
  const perBrand = accounts.map((a) => {
    const rows = videoRows.filter((v) => v.account_id === a.id).flatMap((v) => v.video_platform_status ?? []);
    return {
      id: a.id,
      name: a.name as string,
      paused: Boolean(a.paused),
      videos_per_day: a.videos_per_day,
      enabled_platforms: a.enabled_platforms,
      logo_url: (a.logo_url as string | null) ?? "",
      brand_image_url: (a.brand_image_url as string | null) ?? "",
      uploaded: rows.filter((r) => r.status === "uploaded").length,
      queued: rows.filter((r) => r.status === "pending").length,
      failed: rows.filter((r) => r.status === "failed").length,
    };
  });

  // scoped mode: expose the brand under both `account` and `brand` (callers
  // disagree), with the per-brand queue counts merged in
  const scopedAccount = uuidLike ? accounts.find((a) => a.id === uuidLike) ?? null : null;
  const brandPayload = scopedAccount
    ? {
        ...scopedAccount,
        uploaded: statuses.filter((s) => s.status === "uploaded").length,
        queued: byStatus["pending"] ?? 0,
        failed: byStatus["failed"] ?? 0,
      }
    : null;

  return NextResponse.json({
    account: scopedAccount,
    brand: brandPayload,
    stats: {
      accounts: accounts.length,
      paused: accounts.filter((a) => a.paused).length,
      scraped: uuidLike ? scopedIds.length : scrapedRes.count ?? videoRows.length,
      queued: byStatus["pending"] ?? 0,
      uploaded: done,
      failed: byStatus["failed"] ?? 0,
      uploaded_today: uploadedToday,
      success_rate: attempted > 0 ? done / attempted : null,
      ai_errors_30d: aiErrors,
    },
    daily_uploads: daily,
    platform_breakdown: [...platformMap.values()],
    recent_runs: (runsRes.data ?? [])
      .filter((r: UploadRunRow) => inScope((r as unknown as { account_id?: string }).account_id))
      .map((r: UploadRunRow) => ({
        status: r.status,
        uploaded: r.uploaded,
        failed: r.failed,
        skipped: r.skipped,
        started_at: r.started_at,
      })),
    logs: (logsRes.data ?? []).filter((l: { account_id?: string | null }) => inScope(l.account_id)),
    metrics,
    worker_last_seen: workerLastSeen,
    connections: (connectionsRes.data ?? [])
      .filter((c: { account_id: string | null }) => inScope(c.account_id))
      .map((c: { id: string; kind: string; label: string; status: string; status_message?: string | null; account_id: string | null }) => ({
        id: c.id,
        kind: c.kind,
        label: c.label,
        status: c.status,
        status_message: c.status_message ?? null,
        account_id: c.account_id,
      })),
    brands: perBrand,
  });
}
