import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { badRequest, dbErrorMessage, requireUser, resolveActor, serverError, unauthorized } from "@/lib/api";
import { cloudinaryConfig, uploadImageToCloudinary } from "@/lib/cloudinary";
import { serverEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const DEFAULT_MAX_MB = 5;

const IMAGE_TYPES = new Map([
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"],
  ["png", "image/png"],
  ["webp", "image/webp"],
  ["gif", "image/gif"],
  ["avif", "image/avif"],
]);

type VisualKind = "brand_logo" | "brand_image" | "profile_avatar";

const COLUMN: Record<VisualKind, { table: "accounts" | "tiktok_profiles"; column: string }> = {
  brand_logo: { table: "accounts", column: "logo_url" },
  brand_image: { table: "accounts", column: "brand_image_url" },
  profile_avatar: { table: "tiktok_profiles", column: "avatar_url" },
};

function isVisualKind(value: string): value is VisualKind {
  return value === "brand_logo" || value === "brand_image" || value === "profile_avatar";
}

function cleanUrl(value: string): string {
  const url = value.trim();
  if (!url) return "";
  if (url.length > 1000) return "";
  return /^https?:\/\/\S+$/i.test(url) ? url : "";
}

/** Resolve the row being decorated and prove the caller may see it (RLS). */
async function findTarget(
  db: SupabaseClient,
  kind: VisualKind,
  id: string,
): Promise<{ id: string; ownerId: string } | null> {
  const { table } = COLUMN[kind];
  const { data } = await db.from(table).select("id,user_id").eq("id", id).maybeSingle();
  if (!data) return null;
  return { id: data.id as string, ownerId: data.user_id as string };
}

/** POST: set a brand logo, brand banner image or profile avatar.
 *
 *  Accepts either
 *   - multipart/form-data with `kind`, `account_id`/`profile_id` and an image `file`
 *     (<= VISUAL_MAX_MB, default 5 MB), stored on Cloudinary when configured and in
 *     the Supabase Storage bucket otherwise; or
 *   - JSON `{ kind, account_id|profile_id, url }` to link an already hosted image.
 *
 *  Only the URL is written to the database, so mobile clients download a
 *  pre-sized auto-format variant instead of a full-size original. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const actor = await resolveActor(auth);

  const contentType = request.headers.get("content-type") ?? "";
  let kindRaw = "";
  let targetId = "";
  let urlValue = "";
  let file: File | null = null;

  if (contentType.toLowerCase().includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return badRequest("expected multipart/form-data");
    }
    kindRaw = String(form.get("kind") ?? "");
    targetId = String(form.get("account_id") ?? form.get("profile_id") ?? "").trim();
    urlValue = String(form.get("url") ?? "");
    const maybeFile = form.get("file");
    if (maybeFile instanceof File && maybeFile.size > 0) file = maybeFile;
  } else {
    const body = (await request.json().catch(() => null)) as {
      kind?: unknown;
      account_id?: unknown;
      profile_id?: unknown;
      url?: unknown;
    } | null;
    if (!body) return badRequest("invalid JSON body");
    kindRaw = String(body.kind ?? "");
    targetId = String(body.account_id ?? body.profile_id ?? "").trim();
    urlValue = String(body.url ?? "");
    if (body.url === undefined && body.account_id === undefined && body.profile_id === undefined) {
      return badRequest("expected multipart/form-data or JSON with kind + url");
    }
  }

  if (!isVisualKind(kindRaw)) {
    return badRequest("kind must be brand_logo, brand_image or profile_avatar");
  }
  const kind = kindRaw;
  if (!targetId) {
    return badRequest(kind === "profile_avatar" ? "profile_id is required" : "account_id is required");
  }

  const target = await findTarget(auth.db, kind, targetId);
  if (!target) {
    return badRequest(kind === "profile_avatar" ? "unknown profile for this user" : "unknown brand for this user");
  }

  let finalUrl = "";
  if (file) {
    const extension = (file.name.split(".").pop() ?? "").toLowerCase();
    const mime = IMAGE_TYPES.get(extension);
    if (!mime) return badRequest("only .jpg, .jpeg, .png, .webp, .gif and .avif images are supported");
    if (file.type && !file.type.toLowerCase().startsWith("image/")) {
      return badRequest("the uploaded file is not an image");
    }
    const env = serverEnv();
    const maxMb = Number(process.env.VISUAL_MAX_MB ?? DEFAULT_MAX_MB);
    if (file.size > maxMb * 1024 * 1024) {
      return badRequest(`the image is larger than the ${maxMb} MB limit`);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const cloud = cloudinaryConfig(env);
    if (cloud) {
      try {
        const uploaded = await uploadImageToCloudinary(cloud, bytes, {
          filename: `${randomUUID()}.${extension}`,
          contentType: mime,
          folder: `${actor.ownerId}/visuals`,
        });
        finalUrl = uploaded.url;
      } catch (e) {
        return serverError(e instanceof Error ? e.message : "Cloudinary upload failed");
      }
    } else {
      // fallback: public Supabase Storage bucket, same as self-uploaded videos
      const bucket = env.STORAGE_BUCKET ?? "videos";
      const objectPath = `${target.ownerId}/visuals/${randomUUID()}.${extension}`;
      const admin = await import("@/lib/supabase/admin").then((m) => m.supabaseAdmin());
      const { error: uploadError } = await admin.storage
        .from(bucket)
        .upload(objectPath, bytes, { contentType: mime, upsert: false });
      if (uploadError) return serverError(dbErrorMessage(uploadError));
      finalUrl = `${env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${objectPath}`;
    }
  } else {
    if (!urlValue.trim()) return badRequest("provide an image file or an image URL");
    finalUrl = cleanUrl(urlValue);
    if (!finalUrl) return badRequest("the image URL must start with http:// or https://");
  }

  const { table, column } = COLUMN[kind];
  const { data: updated, error } = await auth.db
    .from(table)
    .update({ [column]: finalUrl })
    .eq("id", target.id)
    .select(`id,${column}`)
    .maybeSingle();
  if (error) return serverError(dbErrorMessage(error));
  if (!updated) return badRequest("could not update this row (permission denied)");
  return Response.json({ kind, id: target.id, url: finalUrl }, { status: 200 });
}
