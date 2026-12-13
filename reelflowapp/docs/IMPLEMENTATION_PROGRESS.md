# Implementation Progress

## Done (this pass)

* Audit of `web/` (features, grants, RLS) against `reelflowapp/` — see
  `FEATURE_PARITY.md`.
* Design tokens rewritten (light-first Atlas + Eclipse), glass system, form
  primitives, sheet/dialog primitives.
* Navigation rebuilt: gate → onboarding | login | tabs, plus stack routes for
  video detail, brand editor, connections and account. Floating 5-item glass tab
  bar with animated active pill and haptics.
* Home dashboard: real stats, worker heartbeat, run-now, brands strip, up next.
* Queue: server-side pagination, debounced search, status filters, skeletons,
  empty/error states, tap-through to the video editor.
* Video editor: caption edit, platform status with error text, source sheet,
  delete with confirmation.
* Brands: list with pause/resume plus a full editor (schedule, times, platforms,
  queue order, timezone, TikTok profiles, delete).
* Activity: paginated log with level filters.
* Settings: run-now, scrape interval, AI provider/models, theme, account links,
  sign out.
* Account and Connections screens.
* Animated launch screen with reduced-motion support and a 6 s safety timeout;
  native splash retuned to the light brand background.
* Cross-platform storage adapter — fixed a hard crash on the web target.

## Removed / consolidated

* Fake Instagram-style feed on Home (hearts, invented durations) — replaced with
  real dashboard data.
* Read-only queue list — replaced by the paginated, filterable queue with real
  actions.
* Duplicated styling per screen — moved to `lib/theme.tsx` tokens and shared
  components.

## Not started (documented gaps)

* Per-video platform toggles and retry-failed (need the service role → web).
* Push notifications, biometric unlock, offline caching.
* Release-build performance profiling on a real device.
* API-backed free-model picker (the dashboard's `/api/models` route is
  cookie-authenticated; the app uses typed model IDs instead).
