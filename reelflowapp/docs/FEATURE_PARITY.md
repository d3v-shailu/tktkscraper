# Website → Mobile Feature Parity

Source of truth: the Next.js dashboard in `web/` (Supabase + RLS + server routes).
Target: the Expo app in `reelflowapp/`.
Legend: **Mobile** = implemented in the app, **Web** = intentionally handled on the dashboard.

| Website feature | Web route | Mobile implementation | Status |
| --- | --- | --- | --- |
| Sign in / sign up / email confirmation | `/login` | `app/login.tsx` | Mobile (parity) |
| Password reset | `/login` link flow | `app/login.tsx` reset mode, `app/account.tsx` | Mobile (parity) |
| Session persistence / expired session | middleware | `lib/supabase.ts` (SecureStore + auto refresh), gate in `app/index.tsx` | Mobile (parity) |
| Overview stats (queued, 24h, failed, success rate) | `/dashboard` | `app/(tabs)/index.tsx` | Mobile (parity) |
| Worker heartbeat + schema version | `/dashboard` | `app/(tabs)/index.tsx`, `(tabs)/settings.tsx` | Mobile (parity) |
| Run pipeline now | `/dashboard` | "Run now" on Home and Settings (inserts `run_requests`) | Mobile (parity) |
| Queue list with platform status | `/dashboard/queue` | `app/(tabs)/queue.tsx` (pagination, search, filters) | Mobile (parity) |
| Videos library with thumbnails | `/dashboard/videos` | Queue cards + cover in `app/video/[id].tsx` | Mobile (parity) |
| Edit title / description | `/dashboard/queue` PATCH | `app/video/[id].tsx` (grant: `update (title, description)`) | Mobile (parity) |
| Delete video | `/dashboard/queue` DELETE | `app/video/[id].tsx` danger zone | Mobile (parity) |
| Toggle per-video platforms | `/dashboard/queue` PATCH `platforms[]` | — | Web only (needs service role) |
| Retry failed uploads | `/dashboard/queue` RPC | — | Web only (needs service role) |
| Brand list / pause / resume | `/dashboard/brands` | `app/(tabs)/brands.tsx` | Mobile (parity) |
| Create / edit brand (schedule, timezone, platforms, queue order) | `/dashboard/brands` | `app/brand/[id].tsx` | Mobile (parity) |
| Delete brand | `/dashboard/brands` | `app/brand/[id].tsx` (cascade warning) | Mobile (parity) |
| TikTok profile add / enable / remove | `/dashboard/brands` | `app/brand/[id].tsx` profiles section | Mobile (parity) |
| Activity log with filters | `/dashboard/logs` | `app/(tabs)/activity.tsx` (level filter, paging) | Mobile (parity) |
| Connection health | `/dashboard/connections` | `app/connections.tsx` (read-only) | Mobile (read) |
| Add / rotate API keys, OAuth connects (YouTube, Meta, TikTok) | `/dashboard/connections` | Deep link via `expo-web-browser` | Web only (service role + OAuth callbacks) |
| AI provider + models | `/dashboard/settings` | `(tabs)/settings.tsx` (provider, primary/fallback, scan interval) | Mobile (parity) |
| Free-model picker (API-backed list) | `/dashboard/settings` | Manual model IDs in Settings | Deferred (`/api/models` is cookie-authenticated) |
| Billing / plans | `/dashboard/billing` | — | Web only (out of app scope) |
| Team invitations | `/dashboard/team` | — | Web only |

## Why some items stay on the web

The mobile client holds only the Supabase anon key plus the user JWT. Anything
needing the service role — per-video platform toggles, the retry RPC, encrypted
connection secrets, OAuth token exchange, billing — cannot be done safely from a
device. The app surfaces that state and links out instead of faking the action.
