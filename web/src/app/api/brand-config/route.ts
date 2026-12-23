import { NextResponse } from "next/server";
import {
  badRequest,
  dbErrorMessage,
  requireUser,
  resolveActor,
  serverError,
  unauthorized,
} from "@/lib/api";

export const dynamic = "force-dynamic";

interface BrandConfigPayload {
  brand_id?: unknown;
  ai_provider?: unknown;
  ai_primary_model?: unknown;
  ai_fallback_model?: unknown;
  ai_requests_per_minute?: unknown;
  apify_actor_id?: unknown;
  scrape_interval_hours?: unknown;
  notify_on_success?: unknown;
  notify_on_failure?: unknown;
  notify_summary?: unknown;
  transcribe_provider?: unknown;
}

function sanitize(
  body: BrandConfigPayload,
): { ok: false; error: string } | { ok: true; values: Record<string, unknown> } {
  const values: Record<string, unknown> = {};

  if (body.brand_id !== undefined) {
    if (typeof body.brand_id !== "string" || !body.brand_id.trim()) {
      return { ok: false, error: "brand_id is required" };
    }
    values.brand_id = body.brand_id;
  }

  if (body.ai_provider !== undefined) {
    if (!["openrouter", "nvidia"].includes(String(body.ai_provider))) {
      return { ok: false, error: "ai_provider must be openrouter or nvidia" };
    }
    values.ai_provider = body.ai_provider;
  }

  if (body.ai_primary_model !== undefined) {
    values.ai_primary_model = body.ai_primary_model === "" ? null : String(body.ai_primary_model);
  }

  if (body.ai_fallback_model !== undefined) {
    values.ai_fallback_model = body.ai_fallback_model === "" ? null : String(body.ai_fallback_model);
  }

  if (body.ai_requests_per_minute !== undefined) {
    const n = Number(body.ai_requests_per_minute);
    if (!Number.isInteger(n) || n < 1 || n > 600) {
      return { ok: false, error: "ai_requests_per_minute must be 1-600" };
    }
    values.ai_requests_per_minute = n;
  }

  if (body.apify_actor_id !== undefined) {
    const id = String(body.apify_actor_id).trim();
    if (!id || id.length > 120) {
      return { ok: false, error: "apify_actor_id must be 1-120 characters" };
    }
    values.apify_actor_id = id;
  }

  if (body.scrape_interval_hours !== undefined) {
    const n = Number(body.scrape_interval_hours);
    if (!Number.isInteger(n) || n < 1 || n > 168) {
      return { ok: false, error: "scrape_interval_hours must be 1-168" };
    }
    values.scrape_interval_hours = n;
  }

  if (body.notify_on_success !== undefined) values.notify_on_success = Boolean(body.notify_on_success);
  if (body.notify_on_failure !== undefined) values.notify_on_failure = Boolean(body.notify_on_failure);
  if (body.notify_summary !== undefined) values.notify_summary = Boolean(body.notify_summary);

  if (body.transcribe_provider !== undefined) {
    if (!["local", "groq"].includes(String(body.transcribe_provider))) {
      return { ok: false, error: "transcribe_provider must be local or groq" };
    }
    values.transcribe_provider = body.transcribe_provider;
  }

  return { ok: true, values };
}

/** GET: fetch brand config for a specific brand. */
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();

  const brandId = new URL(request.url).searchParams.get("brand_id");
  if (!brandId) return badRequest("brand_id query parameter is required");

  const actor = await resolveActor(auth);

  // Verify the brand belongs to the user
  const { data: account, error: accountError } = await auth.db
    .from("accounts")
    .select("id")
    .eq("id", brandId)
    .eq("user_id", actor.ownerId)
    .maybeSingle();

  if (accountError) return serverError(accountError.message);
  if (!account) return badRequest("brand not found for this user");

  const { data, error } = await auth.db
    .from("brand_config")
    .select("*")
    .eq("brand_id", brandId)
    .maybeSingle();

  if (error) return serverError(error.message);

  return NextResponse.json({ brand_config: data });
}

/** POST: create or upsert brand config for a brand. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const actor = await resolveActor(auth);

  const body = (await request.json().catch(() => null)) as BrandConfigPayload | null;
  if (!body) return badRequest("invalid JSON body");

  const result = sanitize(body);
  if (!result.ok) return badRequest(result.error);

  const brandId = result.values.brand_id as string;
  if (!brandId) return badRequest("brand_id is required");

  // Verify the brand belongs to the user
  const { data: account, error: accountError } = await auth.db
    .from("accounts")
    .select("id")
    .eq("id", brandId)
    .eq("user_id", actor.ownerId)
    .maybeSingle();

  if (accountError) return serverError(accountError.message);
  if (!account) return badRequest("brand not found for this user");

  // Upsert brand config (on conflict brand_id do update)
  const admin = await import("@/lib/supabase/admin").then((m) => m.supabaseAdmin());
  const { data, error } = await admin
    .from("brand_config")
    .upsert({
      brand_id: brandId,
      user_id: actor.ownerId,
      ...result.values,
    })
    .select()
    .single();

  if (error) return serverError(dbErrorMessage(error));

  const { audit } = await import("@/lib/audit");
  await audit(admin, {
    userId: auth.userId,
    action: "brand_config.upserted",
    target: brandId,
    detail: { ...result.values },
  });

  return NextResponse.json({ brand_config: data }, { status: 201 });
}

/** PATCH: update brand config for a brand. */
export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const actor = await resolveActor(auth);

  const body = (await request.json().catch(() => null)) as (BrandConfigPayload & { id?: unknown }) | null;
  if (!body) return badRequest("invalid JSON body");

  const brandId = new URL(request.url).searchParams.get("brand_id") || body.brand_id as string;
  if (!brandId) return badRequest("brand_id is required");

  const result = sanitize(body);
  if (!result.ok) return badRequest(result.error);

  // Verify the brand belongs to the user
  const { data: account, error: accountError } = await auth.db
    .from("accounts")
    .select("id")
    .eq("id", brandId)
    .eq("user_id", actor.ownerId)
    .maybeSingle();

  if (accountError) return serverError(accountError.message);
  if (!account) return badRequest("brand not found for this user");

  const admin = await import("@/lib/supabase/admin").then((m) => m.supabaseAdmin());
  const { data, error } = await admin
    .from("brand_config")
    .update(result.values)
    .eq("brand_id", brandId)
    .select()
    .single();

  if (error) return serverError(dbErrorMessage(error));

  const { audit } = await import("@/lib/audit");
  await audit(admin, {
    userId: auth.userId,
    action: "brand_config.updated",
    target: brandId,
    detail: { ...result.values },
  });

  return NextResponse.json({ brand_config: data });
}