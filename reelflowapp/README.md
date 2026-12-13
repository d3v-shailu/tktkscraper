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
| **Onboarding** | Three-slide first-run introduction (shown once, flag in secure storage) |
| **Home** | Real stats (queued / 24h / failed / success rate), worker heartbeat, **Run now**, brands strip, up next |
| **Queue** | Paginated queue with debounced search, status filters (All / Waiting / Published / Failed) and platform chips |
| **Video detail** | Edit title + description, per-platform status with error text, delete with confirmation |
| **Brands** | Brand cards with pause/resume, full editor: schedule, posting times, timezone, platforms, queue order, TikTok profiles |
| **Activity** | Worker + dashboard log with level filters and pagination |
| **Settings** | Run now, scrape interval, AI provider/models, theme, connections, account, sign out |
| **Account / Connections** | Password reset, security notes, connection health (read-only) |

Feature parity with the dashboard is tracked in [`docs/FEATURE_PARITY.md`](docs/FEATURE_PARITY.md).

## UI/UX

- Light-first design system (`Atlas`) with full dark mode (`Eclipse`); every colour,
  radius, spacing step and duration is a token in `src/lib/theme.tsx`
- Glassmorphism kept honest: real blur only on the floating tab bar and bottom sheet,
  translucent fallbacks everywhere else
- Animated launch screen (logo settle, wordmark fade, reduced-motion aware) after the
  native light splash
- Skeletons, empty states, inline errors and toasts on every data screen; haptic ticks
  on tab switches and destructive actions
- Docs: [`design system`](docs/DESIGN_SYSTEM.md), [`architecture`](docs/MOBILE_ARCHITECTURE.md),
  [`testing`](docs/TESTING_REPORT.md), [`progress`](docs/IMPLEMENTATION_PROGRESS.md)

## Stack

Expo SDK 58 · expo-router · react-native-reanimated · @supabase/supabase-js ·
expo-secure-store · expo-blur · expo-image · lucide-react-native · react-native-svg
