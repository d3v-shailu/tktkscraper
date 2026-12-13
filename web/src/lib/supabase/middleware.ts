import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/onboarding"];

/** Refresh the Supabase session cookie and gate protected pages. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Email-confirmation links land back on the app with ?code=...; exchange it
  // here so the user is signed in immediately instead of seeing a logged-out
  // page. NEVER touch API routes: the Google/Meta OAuth callbacks also arrive
  // with ?code=... (their authorization code) and must pass through untouched -
  // stripping it there broke platform connecting entirely.
  const path = request.nextUrl.pathname;
  const confirmCode = request.nextUrl.searchParams.get("code");
  if (confirmCode && !path.startsWith("/api/")) {
    const { error } = await supabase.auth.exchangeCodeForSession(confirmCode);
    if (!error) {
      const url = request.nextUrl.clone();
      url.searchParams.delete("code");
      const next = url.searchParams.get("next") || "/dashboard";
      url.pathname = next.startsWith("/") ? next : "/dashboard";
      url.searchParams.delete("next");
      const redirected = NextResponse.redirect(url);
      for (const cookie of response.cookies.getAll()) {
        redirected.cookies.set(cookie.name, cookie.value, cookie as never);
      }
      return redirected;
    }
    // Exchange failed (used/expired code) - load the page as-is instead of
    // redirecting, so error pages and login keep working.
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user && PROTECTED.some((p) => path.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }
  if (user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}
