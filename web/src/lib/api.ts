import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export interface AuthedContext {
  userId: string;
  user: User;
  db: SupabaseClient;
}

/** Resolve the signed-in user or null.
 *
 *  Two paths, so the same routes serve both clients:
 *  - Native/companion apps (no cookie jar): a Supabase access token in the
 *    Authorization header. It is verified against the auth server, and the
 *    returned user-scoped client carries the same JWT so RLS applies exactly
 *    as it does for browser sessions.
 *  - Browsers: the cookie session, as before. */
export async function requireUser(): Promise<AuthedContext | null> {
  const authHeader = (await headers()).get("authorization") ?? "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (bearer) {
    const { data, error } = await supabaseAdmin().auth.getUser(bearer);
    const user = error ? null : (data.user ?? null);
    if (!user) return null;
    const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: `Bearer ${bearer}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    return { userId: user.id, user, db };
  }
  const db = await supabaseServer();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  return { userId: user.id, user, db };
}

export interface Actor {
  userId: string;
  /** Primary organization of the user. */
  orgId: string;
  /** Owner of that organization: domain rows are created under this user id. */
  ownerId: string;
  role: "owner" | "admin" | "member";
}

/**
 * Resolve the acting user's organization. Domain rows belong to the org owner,
 * so writes go to `ownerId` — that is what makes team sharing work with the
 * unchanged worker pipeline. Falls back to the user themself when the org row
 * is missing (pre-migration data).
 */
export async function resolveActor(auth: AuthedContext): Promise<Actor> {
  const { data } = await auth.db
    .from("memberships")
    .select("org_id, role, organizations!memberships_org_id_fkey(owner_user_id)")
    .order("created_at", { ascending: true })
    .limit(1);
  const row = data?.[0] as
    | { org_id: string; role: string; organizations?: { owner_user_id: string } | null }
    | undefined;
  if (!row?.org_id) {
    return { userId: auth.userId, orgId: "", ownerId: auth.userId, role: "owner" };
  }
  return {
    userId: auth.userId,
    orgId: row.org_id,
    ownerId: row.organizations?.owner_user_id ?? auth.userId,
    role: (row.role as Actor["role"]) ?? "member",
  };
}

/** Actor with at least one of the given roles, or null. */
export function actorHasRole(actor: Actor, roles: Actor["role"][]): boolean {
  return roles.includes(actor.role);
}

export function unauthorized() {
  return NextResponse.json({ error: "not signed in" }, { status: 401 });
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function serverError(message: string) {
  return NextResponse.json({ error: message }, { status: 500 });
}

/** Turn a raw Postgres/PostgREST error into a message the dashboard user can act on. */
export function dbErrorMessage(error: unknown): string {
  const err = (error ?? {}) as { code?: string; message?: string };
  const message = err.message ?? "unknown database error";
  const code = err.code ?? "";
  if (code === "42501" || /permission denied for table/i.test(message)) {
    return `${message} — the database role used for this write has no privileges on the table.` +
      " Server-side writes go through SUPABASE_SERVICE_ROLE_KEY: confirm it is the service_role key" +
      " (not the anon key) and that the grants section of supabase/bundle.sql was applied to this project.";
  }
  if (code === "44000" || /row-level security/i.test(message)) {
    return `${message} — blocked by row-level security: the row does not belong to the signed-in user` +
      " (or the schema/RLS policies are out of date; re-apply supabase/bundle.sql).";
  }
  return message;
}

/**
 * Admin client guarded by an ownership check: the caller must prove, with the
 * user-scoped client, that the row belongs to them before the service role touches it.
 */
export async function withAdminFor(
  check: (db: SupabaseClient) => Promise<boolean>,
): Promise<SupabaseClient | null> {
  const ok = await check(await supabaseServer());
  if (!ok) return null;
  return supabaseAdmin();
}
