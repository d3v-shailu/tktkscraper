import { NextResponse } from "next/server";
import { requireUser, serverError, unauthorized } from "@/lib/api";

export const dynamic = "force-dynamic";

/** POST: ask the worker for a full pipeline pass now (scrape -> describe ->
 *  publish -> connections). The worker's fast tick claims the request and the
 *  summary lands back on the row when the pass finishes. */
export async function POST() {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  // Debounce: the worker runs one pass per claimed request, so a second click
  // while one is pending/running would only queue a duplicate run.
  const { data: pending } = await auth.db
    .from("run_requests")
    .select("id")
    .in("status", ["pending", "running"])
    .limit(1);
  if (pending && pending.length > 0) {
    return NextResponse.json({ ok: true, already_pending: true });
  }
  const { error } = await auth.db
    .from("run_requests")
    .insert({ requested_by: auth.userId });
  if (error) return serverError(error.message);
  return NextResponse.json({ ok: true });
}

/** GET: the caller's recent run requests, newest first (button status line). */
export async function GET() {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const { data, error } = await auth.db
    .from("run_requests")
    .select("id,status,requested_at,finished_at,summary,error")
    .order("requested_at", { ascending: false })
    .limit(5);
  if (error) return serverError(error.message);
  return NextResponse.json({ runs: data ?? [] });
}
