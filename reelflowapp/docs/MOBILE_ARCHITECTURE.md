# Mobile Architecture

```
src/
  app/                     Expo Router routes
    _layout.tsx            providers, stack, animated launch overlay
    index.tsx              route gate (session + first-run)
    onboarding.tsx         first-run introduction -> markOnboarded()
    login.tsx              sign in / sign up / password reset
    (tabs)/_layout.tsx     floating glass tab bar (Home, Queue, Brands, Activity, Settings)
    (tabs)/index.tsx       dashboard: stats, worker, run-now, brands strip, up next
    (tabs)/queue.tsx       paginated queue, search, filters
    (tabs)/brands.tsx      brand list, pause/resume, create entry point
    (tabs)/activity.tsx    activity log with level filters
    (tabs)/settings.tsx    automation, AI writer, appearance, account links
    video/[id].tsx         caption editor, platform status, delete
    brand/[id].tsx         brand editor (schedule, platforms, profiles, delete)
    connections.tsx        connection health (read-only) + dashboard link
    account.tsx            profile, password reset, security notes, sign out
  components/
    glass.tsx              GlassView / GlassCard / SectionHead
    forms.tsx              Field, TextField, PrimaryButton, Segmented, ToggleRow, Stepper, CheckRow
    sheet.tsx              GlassSheet, ConfirmDialog
    launch.tsx             animated launch screen (stage 2)
    ui.tsx                 logo, chips, avatar, skeletons, empty state, animated numbers
  lib/
    api.ts                 auth + overview + demo data (legacy surface used by Home)
    queue.ts               queue_view reads, video detail, caption update, delete
    brands.ts              accounts + tiktok_profiles CRUD, slug/time helpers
    account.ts             user_settings, connections, activity_logs, run_requests, reset mail
    config.ts              web app URL, demo-mode guard, error mapping
    supabase.ts            client + storage adapter
    storage.ts             Keychain/Keystore on device, localStorage on the web preview
    boot.tsx               boot context + first-run flag
    theme.tsx              design tokens and theme provider
    schedule.ts            posting-time formatting
```

## Data flow

* Every read is a PostgREST select under the signed-in user's JWT; RLS scopes
  rows to `user_id = auth.uid()`.
* Writes are limited to what the database grants: `accounts` and
  `tiktok_profiles` (full CRUD), `videos` (update of title/description, delete),
  `user_settings` (select/update), `run_requests` (insert).
* No service-role key, secret or third-party API key ships in the bundle.
  `EXPO_PUBLIC_*` holds only the Supabase URL and anon key.
* Demo mode (no `EXPO_PUBLIC_SUPABASE_URL`) serves sample reads and refuses
  writes with an explicit message (`lib/config.ts`), so no control silently lies.

## Startup sequence

1. Native splash from `app.json` (light brand background + logo, no white flash).
2. `SplashScreen.hideAsync()` on the first React frame.
3. Animated launch overlay (`components/launch.tsx`) runs while the gate resolves
   the session and first-run flag; it exits as soon as the route is known. A 6 s
   safety timer guarantees nobody is trapped on the overlay.
4. Gate routes to onboarding (first run), login, or tabs.

## Backend boundary

| Action | Where | Why |
| --- | --- | --- |
| Read queue, brands, logs, settings, connections | App (RLS) | Owner-scoped reads are safe with the anon key |
| Edit caption, delete video, brand/profile CRUD, settings update, run-now | App (RLS grants) | Explicitly granted to `authenticated` |
| Platform toggles, retry uploads, keys, OAuth, billing | Dashboard | Needs the service role and server-side secrets |
