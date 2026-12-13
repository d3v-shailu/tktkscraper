# Testing Report

Commands executed in `reelflowapp/` on this machine (Windows, Expo SDK 58).

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | clean, 0 errors |
| Android bundle | `npx expo export --platform android` | success — Hermes bundle 7.7 MB in `dist/` |
| Dependency health | `npx expo-doctor` | 2 pre-existing advisories (8 packages behind SDK patch versions); no new issues introduced |
| Web render (dev preview) | `npx expo start --web`, GET `/`, `/login`, `/onboarding`, `/connections`, `/account` | HTTP 200, SSR renders with no exceptions, expected copy present in the HTML |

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

## Manual smoke checklist (device or emulator)

1. Cold start: native splash → animated launch → onboarding (first run only).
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
