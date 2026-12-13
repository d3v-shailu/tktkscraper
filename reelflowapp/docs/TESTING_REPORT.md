# Testing Report

Commands executed in `reelflowapp/` on this machine (Windows, Expo SDK 58).

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | clean, 0 errors |
| Android bundle | `npx expo export --platform android` | success — Hermes bundle in `dist/` |
| Web render after rebuild | GET `/welcome`, `/`, `/login`, `/onboarding`, `/account`, `/about`, `/calendar`, `/more` | 200 on all; `/welcome` verified to contain hero, features and how-it-works copy |
| Dependency health | `npx expo-doctor` | 2 pre-existing advisories (8 packages behind SDK patch versions); no new issues introduced |
| Web app (VELTRIX rebrand) | `npx tsc --noEmit`, `npx vitest run`, `npx next build` | tsc clean, 30/30 tests pass, production build succeeds |
| Web render (dev preview) | `npx expo start --web`, GET `/`, `/login`, `/onboarding`, `/more`, `/calendar`, `/settings`, `/activity`, `/about`, `/connections` | HTTP 200 on all, no runtime errors, VELTRIX copy present |

The web preview surfaced a real bug that is now fixed: `expo-secure-store` has no
web implementation, so the Supabase session adapter crashed during render.
`lib/storage.ts` now uses Keychain/Keystore on device and `localStorage` on web.

## Schema resilience (production bug fixed)

A production project reported `queue_view.tiktok does not exist` — that project
had not applied migration 0006, so the view had no TikTok column and the whole
queue screen failed. `lib/queue.ts` now probes four column sets (with/without
`thumbnail_url`, with/without `tiktok`), caches the first one the server accepts,
normalises missing columns to `null`, and omits `tiktok` from the failed-upload
filter when the column is unavailable. The same tolerance applies to
`videos.thumbnail_url` in the video detail query. Result: the app works on old
and new schemas instead of showing a PostgREST error.

## What was NOT verified — stated plainly

* No Android emulator or physical device was attached, so no interactive pass, no
  screenshots and no frame-rate measurement were performed. No 60 FPS claim is
  made anywhere in this repo.
* Authenticated journeys (queue actions, video editor, brand editor, activity,
  settings writes) were not exercised against the production Supabase project
  from this machine. They are covered by type checks plus the privilege audit in
  `docs/FEATURE_PARITY.md` (each write maps to an explicit grant in
  `supabase/migrations`).
* Blur cost on low-end Android is unmeasured; blur is confined to the tab bar and
  the bottom sheet to keep that risk small.
* Push notifications, offline caching and biometric unlock are not implemented.

## Presentation-layer rebuild pass

Root causes fixed (not covered up):

* **Box-inside-box** — the old `GlassCard` rendered a BlurView plus a translucent
  background on every card; on Android the tint stacked over surfaces and read as
  a white rectangle inside grey cards. Replaced by a three-type surface system
  (`Surface` solid / `FlatRow` transparent / featured navy), blur is now only on
  the tab bar, drawer and sheets.
* **Typography** — Manrope 400/500/600/700 loaded with `expo-font` before the
  splash hides; weights 800+ eliminated; every explicit text style now carries a
  `fontFamily` token, so no system-font mixing.
* **Activity overlap** — the absolute-positioned severity dot sat on top of the
  text container; the timeline now uses a dedicated 36dp icon column, date
  grouping (Today/Yesterday/Earlier), human titles, UUID shortening and secret
  redaction, with the raw message only in the detail sheet.
* **Entry flow** — cold launch now lands on a native product landing page
  (`/welcome`); the dashboard opens only via "Open Dashboard". Sessions are
  restored, not discarded. Onboarding stays first-run only.
* **Misleading upcoming content** — Home filters to videos that are neither
  published nor failed; metrics use one surface with a 2x2 divided grid; the
  publishing chart uses real `video_platform_status` history only.
* Official logo (`images/Veltrix Orbit Logo.png`) integrated: symbol-only mark
  for tiles/splash/adaptive icon, full logo for landing/nav/web; the website now
  uses the same asset (`web/public/veltrix-logo.png`).

## VELTRIX rebrand + redesign pass

* Replaced every user-facing "ReelFlow" string in the app and the website with
  VELTRIX (identifiers, storage keys, package ids and deep-link scheme are
  unchanged on purpose so existing installs and sessions keep working).
* New palette: navy #08132D + crimson #D4143D, purple gradients removed from the
  app and from the website's `globals.css` theme tokens.
* Navigation rebuilt around five labelled tabs (Home, Content, Calendar, Brands,
  More) plus a left drawer, stack routes for settings/activity/about/details.
* New screens: Calendar (real publishing history), More hub, About.
* Header treatment switched from oversized gradient bands to compact surface
  headers; metric labels no longer clip ("SUCCES S" is gone), success rate shows
  N/A instead of a misleading 0%.

## Manual smoke checklist (device or emulator)

1. Cold start: native splash → animated launch → onboarding (first run only).
1b. Drawer opens from the Home menu button, every group navigates correctly.
2. Sign in, force-quit, reopen: session restored straight into the tabs.
3. Queue: search, switch filters, scroll to paginate, open a video, save a
   caption, delete a queued video.
4. Brands: create a brand, add a TikTok profile, pause/resume, delete.
5. Settings: run now, change the AI model, switch theme, sign out.
6. Activity: switch level filters, pull to refresh.
7. Connections: refresh and open the dashboard link.
8. Android hardware back: from video/brand/connections/account returns to tabs.

## Build commands

```bash
cd reelflowapp
npx expo start -c              # dev (Metro), needs .env with EXPO_PUBLIC_SUPABASE_*
npx expo export --platform android
eas build -p android --profile preview     # APK
eas build -p android --profile production  # AAB
```
