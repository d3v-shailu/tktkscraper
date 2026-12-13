/** Runtime configuration shared by the mobile app.
 *
 *  The mobile client talks to Supabase directly under the signed-in user's
 *  JWT (row-level security scopes every row). Anything that needs the service
 *  role — platform toggles, OAuth connect flows, API keys, retrying uploads —
 *  is handled by the web dashboard, which the app links to.
 */

/** Public web dashboard (key management, OAuth connects, billing). */
export const WEB_APP_URL =
  process.env.EXPO_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "https://tk-tk-scraper.vercel.app";

/** Deep web routes the app links out to. */
export const webRoutes = {
  connections: `${WEB_APP_URL}/dashboard/connections`,
  billing: `${WEB_APP_URL}/dashboard/billing`,
  settings: `${WEB_APP_URL}/dashboard/settings`,
};

/** In demo mode (no Supabase env) reads return bundled sample data, while
 *  writes are refused with this message instead of silently doing nothing. */
export const DEMO_LOCK_MESSAGE =
  "Demo mode — add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to reelflowapp/.env to connect your own project.";

export class DemoBlockedError extends Error {
  constructor() {
    super(DEMO_LOCK_MESSAGE);
    this.name = "DemoBlockedError";
  }
}

/** Throw for any attempted write while the app has no backend. */
export function assertWritable(live: boolean): void {
  if (!live) throw new DemoBlockedError();
}

/** Turn a Supabase/PostgREST failure into a message that is safe to show. */
export function readError(error: { message?: string } | null | undefined, fallback: string): string {
  if (!error) return fallback;
  const message = error.message ?? fallback;
  if (/permission denied|row-level security|JWT/i.test(message)) {
    return "You don't have permission for this action. Sign in again or check your plan.";
  }
  if (/Failed to fetch|Network request failed|timed out/i.test(message)) {
    return "Network problem — check your connection and try again.";
  }
  return message;
}
