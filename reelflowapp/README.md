# ReelFlow Mobile

**Your content, on autopilot.**

React Native (Expo) companion app for the ReelFlow web dashboard — live queue,
brand controls and worker health in your pocket.

## Run it

```bash
cd reelflowapp
npm install
npx expo start
```

Scan the QR code with **Expo Go** (Android/iOS) or press `a` / `i` for a simulator.

## Live mode vs demo mode

The app runs in **demo mode** out of the box (bundled sample data, simulated sign-in) so
you can explore everything immediately.

For **live mode** against your ReelFlow backend:

```bash
cp .env.example .env
# fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
npx expo start --clear
```

In live mode the app talks **directly to your project's Supabase** under the signed-in
user's JWT — row-level security scopes every query, so a user only ever sees their own
brands, queue and logs. Auth sessions are stored in the device's encrypted SecureStore.

## What's inside

| Screen | What it does |
|---|---|
| **Home** | Animated stat tiles (queued / 24h / success rate / failed), live worker heartbeat pulse, "up next" queue preview |
| **Queue** | Full publish queue with per-platform status chips (YT · IG · FB), source links, pull-to-refresh |
| **Brands** | Brand schedules, posting windows, platform list — **pause/resume a brand** (RLS-secured write) |
| **Settings** | Connection status, worker health, condensed API-key guides, sign out |

## UI/UX

- Dark lime/teal design system mirroring the web app (`src/lib/theme.ts`)
- Entrance reveals, spring press feedback, animated counters and a pulsing live dot —
  all on `react-native-reanimated`
- Custom SVG logo recreating the app icon glyph (`src/components/ui.tsx`)
- Haptic ticks on tab switches
- App icon / adaptive icon / splash: generated brand asset in `assets/images/`

## Stack

Expo SDK 58 · expo-router · react-native-reanimated · @supabase/supabase-js ·
expo-secure-store · lucide-react-native · react-native-svg
