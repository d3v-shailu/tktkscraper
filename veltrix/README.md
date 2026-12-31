# VELTRIX (Flutter)

**Automate. Publish. Amplify.** — the production Flutter app for the VELTRIX
content automation platform. *Graphite & Gold* design system (graphite
surfaces with golden orange accents), frosted five-tab floating navigation,
brand splash and smooth motion throughout.

- **Production mode** — talks to your Supabase project under the signed-in
  user's JWT; every query is scoped by row-level security. No sample data,
  no demo sign-in: an unconfigured build shows empty states and blocks
  writes with a clear message instead.

## What's inside

| Area | Details |
| --- | --- |
| Splash | 4-beat brand sequence (canvas → mark → wordmark → fade into app) with real boot progress |
| Onboarding | 3 slides, swipe + skip, persisted "seen" flag |
| Auth | Sign in / sign up / password reset (Supabase GoTrue), inline validation |
| Home | Greeting, brand selector, run automation, quick actions, metrics, publishing chart |
| Content | Paged video queue with search + status filters, caption editor |
| Calendar | Publishing history + automation management |
| Brands | Brand cards, posting plans, profiles and pause controls |
| More | Settings (scrape interval, AI writer, theme), Activity log, Connections, About |
| Navigation | Floating frosted-glass pill: Home · Content · Calendar · Brands · More |
| Themes | Graphite & Gold light / dark (plus follow system), persisted, animated |

## Toolchain (already installed on this PC)

| Tool | Location |
| --- | --- |
| Flutter 3.50.4 (stable) | `C:\flutter` |
| Temurin JDK 17 | `C:\Android\jdk-17` |
| Android SDK (platform-tools, android-36, build-tools 36) | `C:\Android\sdk` |
| adb | `C:\Android\sdk\platform-tools` |
| scrcpy (mirror + control your phone on the laptop) | `C:\Android\scrcpy` |

`JAVA_HOME`, `ANDROID_HOME`, `ANDROID_SDK_ROOT` and the matching `PATH`
entries were set at user level. Open a **new** terminal after installing.

**Android Studio is not required and was not installed** — the Gradle builds
use the command-line SDK only.

## Run it on your phone

1. On the phone: **Settings → Developer options → USB debugging → On**
   (tap *Build number* 7× to unlock Developer options if needed).
2. Plug the phone into the laptop and accept the "Allow USB debugging?" prompt.

```powershell
adb devices                 # should list your phone
cd D:\Development\TikTokUploader\TikTokUploader\veltrix
flutter run                 # install + launch on the phone (debug)
```

Or build once and install the APK:

```powershell
flutter build apk --debug
adb install -r build\app\outputs\flutter-apk\app-debug.apk
```

### Mirror the phone on the laptop (scrcpy)

```powershell
scrcpy                        # mirror + control
scrcpy --no-audio --max-size 1024
```

### Wireless ADB (no cable)

First pair over USB, then:

```powershell
adb tcpip 5555
adb connect <PHONE_IP>:5555   # find the IP under Settings → Wi-Fi → details
```

Both `flutter run` and `scrcpy` work over Wi‑Fi afterwards.

## Backend configuration

The compiled-in defaults point at the VELTRIX Supabase project. Point the app
at a different project at build time:

```powershell
flutter run --dart-define=SUPABASE_URL=https://YOURPROJECT.supabase.co `
            --dart-define=SUPABASE_ANON_KEY=YOUR_ANON_KEY

# or keep everything in a JSON file
flutter run --dart-define-from-file=env.json
```

Sign in with a real account from your Supabase project (GoTrue email auth).
Without credentials the app still boots: screens show their empty states and
write actions fail with "VELTRIX isn't connected to a Supabase project yet…".

## Checks & tests

```powershell
flutter analyze            # static analysis (0 issues expected)
dart test test/data        # pure-Dart data-layer tests (fast, no emulator)
flutter test               # widget tests (boot, onboarding, landing page)
```

> **Note for this PC:** Windows **Smart App Control** is kept **on**, and it
> blocks the unsigned Flutter engine tools needed for AOT/release builds and
> the widget-test runner (`flutter_tester.exe`, `gen_snapshot.exe`,
> `font-subset.exe`). Practical consequences:
>
> - `flutter build apk --debug`, `flutter run` (debug) and `flutter build web`
>   all work — use those.
> - The ready-to-install APK is `build\app\outputs\flutter-apk\app-debug.apk`.
> - Run tests with `dart test test/data` (pure Dart, not affected).
> - `flutter test`, `flutter run --release` and `--profile` builds will keep
>   failing until Smart App Control is turned off in
>   *Windows Security → App & browser control* (one-way switch, user's call).

## Project layout

```
lib/
  main.dart              entry point
  app/                   root widget, session gate, routing helpers
  config/                env (--dart-define), secure storage
  data/                  Supabase REST client, services, helpers
  screens/               all screens (home, content, calendar, brands, more…)
  state/                 AppServices graph + InheritedWidget scope
  theme/                 Graphite & Gold palettes + ThemeController
  widgets/               shared UI kit (cards, buttons, sheets, animations)
android/                 Gradle project (com.veltrix.app / "VELTRIX")
web/                     PWA shell
test/                    unit + widget tests
```

The Android application id is `com.veltrix.app` and the launcher icons are
generated from `assets/images/` via `flutter_launcher_icons` (re-run with
`dart run flutter_launcher_icons`).
