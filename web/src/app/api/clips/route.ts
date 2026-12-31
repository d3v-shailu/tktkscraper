import { randomUUID } from "node:crypto";
import { badRequest, dbErrorMessage, requireUser, resolveActor, serverError, unauthorized } from "@/lib/api";
import { serverEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const CAPTION_STYLES = new Set(["bold", "clean", "minimal", "karaoke", "box", "comic"]);
const MODES = new Set(["quick", "standard", "deep"]);
const VIDEO_TYPES = new Map([
  ["mp4", "video/mp4"],
  ["mov", "video/quicktime"],
  ["webm", "video/webm"],
]);

function httpUrl(value: unknown): string {
  const url = String(value ?? "").trim();
  if (url.length < 8 || url.length > 2000) return "";
  return /^https?:\/\/\S+$/i.test(url) ? url : "";
}

function boolValue(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "on"].includes(String(value ?? "").trim().toLowerCase());
}

/** GET: clip jobs + rendered clips visible to the caller, newest first.
 *  Optional `?account=<uuid>` scopes both lists to one brand. */
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const account = new URL(request.url).searchParams.get("account")?.trim() || "";
  const uuidLike = /^[0-9a-f-]{36}$/i.test(account) ? account : "";

  let jobsQuery = auth.db
    .from("clip_jobs")
    .select(
      "id,account_id,source_url,source_title,caption_style,mode,hook_title,clip_count,status,error,created_at,updated_at",
    )
    .order("created_at", { ascending: false })
    .limit(30);
  let clipsQuery = auth.db
    .from("clips")
    .select(
      "id,account_id,job_id,video_id,title,description,hook,start_seconds,end_seconds,duration_seconds,score,clip_url,thumbnail_url,caption_style,created_at",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (uuidLike) {
    jobsQuery = jobsQuery.eq("account_id", uuidLike);
    clipsQuery = clipsQuery.eq("account_id", uuidLike);
  }
  const [jobsRes, clipsRes] = await Promise.all([jobsQuery, clipsQuery]);
  const error = jobsRes.error || clipsRes.error;
  if (error) return serverError(dbErrorMessage(error));
  return Response.json({ jobs: jobsRes.data ?? [], clips: clipsRes.data ?? [] });
}

/** POST: queue one long source video for Clip Studio.
 *
 *  JSON `{ account_id, source_url, source_title?, caption_style?, mode?, hook_title?, clip_count? }`
 *  or multipart `account_id` + a video `file` (stored in the public bucket).
 *  The worker renders the highlights server-side; nothing runs on the phone. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const actor = await resolveActor(auth);
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();

  let accountId = "";
  let sourceUrl = "";
  let sourceTitle = "";
  let captionStyle = "bold";
  let mode = "standard";
  let hookTitle = false;
  let clipCount = 3;
  let multipart: FormData | null = null;

  if (contentType.includes("multipart/form-data")) {
    try {
      multipart = await request.formData();
    } catch {
      return badRequest("expected multipart/form-data");
    }
    accountId = String(multipart.get("account_id") ?? "").trim();
    sourceUrl = httpUrl(multipart.get("source_url"));
    sourceTitle = String(multipart.get("source_title") ?? "").trim();
    captionStyle = String(multipart.get("caption_style") ?? "bold").trim();
    mode = String(multipart.get("mode") ?? "standard").trim();
    hookTitle = boolValue(multipart.get("hook_title"));
    clipCount = Number(multipart.get("clip_count") ?? 3);
  } else {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return badRequest("invalid JSON body");
    accountId = String(body.account_id ?? "").trim();
    sourceUrl = httpUrl(body.source_url);
    sourceTitle = String(body.source_title ?? "").trim();
    captionStyle = String(body.caption_style ?? "bold").trim();
    mode = String(body.mode ?? "standard").trim();
    hookTitle = boolValue(body.hook_title);
    clipCount = Number(body.clip_count ?? 3);
  }

  if (!/^[0-9a-f-]{36}$/i.test(accountId)) return badRequest("account_id is required");
  if (!CAPTION_STYLES.has(captionStyle)) {
    return badRequest("caption_style must be bold, clean, minimal, karaoke, box or comic");
  }
  if (!MODES.has(mode)) {
    return badRequest("mode must be quick, standard or deep");
  }
  if (!Number.isInteger(clipCount) || clipCount < 1 || clipCount > 8) {
    return badRequest("clip_count must be 1-8");
  }
  sourceTitle = sourceTitle.slice(0, 300);

  // The brand must be accessible to the caller; its owner id is the row owner.
  const { data: account, error: accountError } = await auth.db
    .from("accounts")
    .select("id,user_id")
    .eq("id", accountId)
    .maybeSingle();
  if (accountError) return serverError(dbErrorMessage(accountError));
  if (!account) return badRequest("unknown brand for this user");

  const file = multipart?.get("file");
  if (file instanceof File && file.size > 0) {
    const extension = (file.name.split(".").pop() ?? "").toLowerCase();
    const mime = VIDEO_TYPES.get(extension);
    if (!mime) return badRequest("only .mp4, .mov and .webm source videos are supported");
    const env = serverEnv();
    const maxMb = Number(process.env.UPLOAD_MAX_MB ?? 100);
    if (file.size > maxMb * 1024 * 1024) {
      return badRequest(`the source video is larger than the ${maxMb} MB limit`);
    }
    const bucket = env.STORAGE_BUCKET ?? "videos";
    const objectPath = `${account.user_id}/clip-sources/${randomUUID()}.${extension}`;
    const admin = await import("@/lib/supabase/admin").then((m) => m.supabaseAdmin());
    const { error: uploadError } = await admin.storage
      .from(bucket)
      .upload(objectPath, new Uint8Array(await file.arrayBuffer()), { contentType: mime });
    if (uploadError) return serverError(dbErrorMessage(uploadError));
    sourceUrl = `${env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${objectPath}`;
    if (!sourceTitle) sourceTitle = file.name.replace(/\.[^.]+$/, "").slice(0, 300);
  } else if (!sourceUrl) {
    return badRequest("provide a source_url or upload a video file");
  }

  const { data, error } = await auth.db
    .from("clip_jobs")
    .insert({
      user_id: account.user_id as string,
      account_id: accountId,
      source_url: sourceUrl,
      source_title: sourceTitle,
      caption_style: captionStyle,
      mode,
      hook_title: hookTitle,
      clip_count: clipCount,
    })
    .select()
    .single();
  if (error) {
    const message = dbErrorMessage(error);
    if (/clip_jobs|schema cache|does not exist/i.test(message)) {
      return serverError(`${message} — apply supabase/migrations/0022_visuals_and_clips.sql first.`);
    }
    return serverError(message);
  }
  void actor;
  return Response.json({ job: data }, { status: 201 });
}

/** PATCH: approve a rendered clip → enqueue it into the publish queue.
 *  Calls the security-definer `enqueue_clip_for_user` RPC (migration 0022). */
export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return badRequest("clip id is required");
  const { data, error } = await auth.db.rpc("enqueue_clip_for_user", { p_clip_id: id });
  if (error) {
    const message = dbErrorMessage(error);
    if (error.code === "PGRST202" || /enqueue_clip_for_user/i.test(message)) {
      return serverError(
        `${message} — apply supabase/migrations/0022_visuals_and_clips.sql to enable approving clips.`,
      );
    }
    return serverError(message);
  }
  const row = (data as { video_id: string; inserted: boolean; queue_rank: number }[] | null)?.[0] ?? null;
  if (!row) return badRequest("clip could not be queued (it may have no rendered file yet)");
  return Response.json({ queued: row });
}

/** DELETE: remove a clip row (owner RLS enforced). `?id=<uuid>` */
export async function DELETE(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return badRequest("id query parameter is required");
  const { error } = await auth.db.from("clips").delete().eq("id", id);
  if (error) return serverError(dbErrorMessage(error));
  return Response.json({ ok: true });
}
