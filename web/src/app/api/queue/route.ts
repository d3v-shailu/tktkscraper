import { NextResponse } from "next/server";
import { badRequest, requireUser, serverError, unauthorized } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Queue view: videos with their per-platform statuses, oldest-rank first. */
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const params = new URL(request.url).searchParams;
  const accountId = params.get("account_id");
  const limit = Math.min(Number(params.get("limit") ?? 50) || 50, 200);
  const offset = Math.max(Number(params.get("offset") ?? 0) || 0, 0);

  let query = auth.db
    .from("videos")
    .select("id,account_id,title,description,thumbnail_url,video_url,queue_rank,created_at,video_platform_status(status,platform,attempts,last_error,external_url,uploaded_at),video_metrics(views,likes)")
    .order("queue_rank", { ascending: true })
    .range(offset, offset + limit - 1);
  if (accountId) query = query.eq("account_id", accountId);
  const [{ data, error }, { count: total, error: totalError }] = await Promise.all([
    query,
    auth.db.from("videos").select("id", { count: "exact", head: true }),
  ]);
  if (error) return serverError(error.message);
  return NextResponse.json({
    videos: data ?? [],
    total: totalError ? null : total ?? null,
    capped: (data?.length ?? 0) < (total ?? 0),
  });
}

/** POST: retry failed uploads — for an account, or one video (service-role RPC,
 *  ownership checked first with the user client). */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const body = (await request.json().catch(() => null)) as {
    account_id?: unknown;
    video_id?: unknown;
  } | null;
  const videoId = typeof body?.video_id === "string" ? body.video_id : "";
  if (videoId) {
    const { data: owned } = await auth.db
      .from("videos")
      .select("id,account_id")
      .eq("id", videoId)
      .maybeSingle();
    if (!owned) return badRequest("video not found for this user");
    const { error } = await supabaseAdmin().rpc("retry_failed_uploads", {
      p_account_id: (owned as { account_id: string }).account_id,
      p_video_id: videoId,
    });
    if (error) return serverError(error.message);
    return NextResponse.json({ ok: true });
  }
  const accountId = typeof body?.account_id === "string" ? body.account_id : "";
  if (!accountId) return badRequest("account_id or video_id is required");

  const { data: owned, error: checkError } = await auth.db
    .from("accounts")
    .select("id")
    .eq("id", accountId)
    .maybeSingle();
  if (checkError) return serverError(checkError.message);
  if (!owned) return badRequest("account not found for this user");

  const { error } = await supabaseAdmin().rpc("retry_failed_uploads", {
    p_account_id: accountId,
    p_video_id: null,
  });
  if (error) return serverError(error.message);
  return NextResponse.json({ ok: true });
}

const PLATFORMS = new Set(["youtube", "instagram", "facebook", "tiktok"]);

/** PATCH {id, title?, description?, platforms?}: edit a queued video before it
 *  publishes. title/description go through the user grant; platforms toggles
 *  are written with the service role after an ownership check (the status
 *  table has no user-facing write policy). Uploaded rows are never deleted —
 *  disabling a platform only drops work that is still pending. */
export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
    title?: unknown;
    description?: unknown;
    platforms?: unknown;
  } | null;
  if (!body || typeof body.id !== "string") return badRequest("id is required");

  if (Array.isArray(body.platforms)) {
    const platforms = body.platforms;
    if (
      platforms.length === 0 ||
      platforms.some((p) => typeof p !== "string" || !PLATFORMS.has(p))
    ) {
      return badRequest("platforms must be a non-empty list of youtube/instagram/facebook/tiktok");
    }
    const { data: owned } = await auth.db
      .from("videos")
      .select("id,account_id")
      .eq("id", body.id)
      .maybeSingle();
    if (!owned) return badRequest("video not found for this user");
    const admin = await import("@/lib/supabase/admin").then((m) => m.supabaseAdmin());
    const wanted = platforms as string[];
    const { data: existing } = await admin
      .from("video_platform_status")
      .select("platform,status")
      .eq("video_id", body.id);
    const current = new Set((existing ?? []).map((r: { platform: string }) => r.platform));
    const uploaded = new Set(
      (existing ?? [])
        .filter((r: { status: string }) => r.status === "uploaded")
        .map((r: { platform: string }) => r.platform),
    );
    const toAdd = wanted.filter((p) => !current.has(p));
    const toRemove = [...current].filter((p) => !wanted.includes(p));
    const { data: accountRow } = await admin
      .from("accounts")
      .select("enabled_platforms")
      .eq("id", (owned as { account_id: string }).account_id)
      .maybeSingle();
    const enabled = new Set(
      ((accountRow as { enabled_platforms?: string[] } | null)?.enabled_platforms ?? []) as string[],
    );
    if (toAdd.length > 0) {
      const { error: insertError } = await admin.from("video_platform_status").upsert(
        toAdd.map((platform) => ({
          video_id: body.id,
          user_id: auth.userId,
          platform,
          status: "pending",
        })),
        { onConflict: "video_id,platform", ignoreDuplicates: true },
      );
      if (insertError) return serverError(insertError.message);
    }
    const removable = toRemove.filter((p) => !uploaded.has(p));
    if (removable.length > 0) {
      const { error: deleteError } = await admin
        .from("video_platform_status")
        .delete()
        .eq("video_id", body.id)
        .in("platform", removable)
        .in("status", ["pending", "failed", "skipped"]);
      if (deleteError) return serverError(deleteError.message);
    }
    const skippedEnabled = [...wanted].filter((p) => !enabled.has(p));
    const { audit } = await import("@/lib/audit");
    await audit(admin, {
      userId: auth.userId,
      action: "video.platforms_updated",
      target: String(body.id),
      detail: { added: toAdd, removed: removable, not_account_enabled: skippedEnabled },
    });
    return NextResponse.json({ ok: true, platforms: wanted });
  }

  const values: Record<string, string> = {};
  if (body.title !== undefined) {
    const title = String(body.title).trim();
    if (title.length > 300) return badRequest("title must be at most 300 characters");
    values.title = title;
  }
  if (body.description !== undefined) {
    const description = String(body.description).trim();
    if (description.length > 2000) return badRequest("description must be at most 2000 characters");
    values.description = description;
  }
  if (Object.keys(values).length === 0) return badRequest("nothing to update");
  const { data, error } = await auth.db
    .from("videos")
    .update(values)
    .eq("id", body.id)
    .select("id,title,description")
    .single();
  if (error) return serverError(error.message);
  return NextResponse.json({ video: data });
}

/** DELETE ?id=: remove a queued video (its platform statuses cascade). */
export async function DELETE(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("id query parameter is required");
  const { error } = await auth.db.from("videos").delete().eq("id", id);
  if (error) return serverError(error.message);
  const admin = await import("@/lib/supabase/admin").then((m) => m.supabaseAdmin());
  const { audit } = await import("@/lib/audit");
  await audit(admin, { userId: auth.userId, action: "video.deleted", target: id });
  return NextResponse.json({ ok: true });
}
