# Design System

All tokens live in `src/lib/theme.tsx`; screens never hardcode colours, radii or
timings.

## Palette — light-first "Atlas", dark "Eclipse"

| Token | Light | Dark |
| --- | --- | --- |
| bg | #F5F7FB | #0C0B12 |
| surface | #FFFFFF | #16151F |
| surface2 | #EEF2F7 | #1E1D2A |
| border | #E2E8F0 | #2A2938 |
| text | #172033 | #F4F2FA |
| muted | #64748B | #9B97AC |
| faint | #94A3B8 | #5C5870 |
| accent | #6366F1 | #818CF8 |
| accent2 | #818CF8 | #A5B4FC |
| ok | #16A34A | #34D399 |
| warn | #D97706 | #FBBF24 |
| err | #DC2626 | #F87171 |

Glass recipes: `glassBg`, `glassBorder`, `glassTint`, `blurIntensity`
(48 light / 56 dark).

## Scales

* Spacing 4-based: `spacing.xs` 4, `s` 8, `m` 12, `l` 16, `xl` 24, `xxl` 32,
  `xxxl` 48.
* Radius: `s` 12, `m` 16, `l` 20, `xl` 28.
* Type: `type.title`, `.section`, `.body`, `.caption`, `.label`, `.data`.
* Motion: 140 / 220 / 320 ms with a shared spring `{ damping: 18, stiffness: 260 }`.

## Hero bands (`components/hero.tsx`)

Every top-level screen opens with a saturated gradient band
(`accent → #8B7CF8` in light, `accent → #3F3A82` in dark) that bleeds under the
status bar and carries the screen title, an eyebrow, optional actions and
floating translucent stat tiles. Pushed screens use the compact `DetailHero`
(back circle + title + subtitle).

* `ScreenHero` — tab screens
* `DetailHero` — pushed screens
* `HeroAction` — frosted round icon button
* `HeroPill` — white primary CTA on the band
* `HeroStat` — translucent KPI tile

The band is a static gradient with two decorative translucent orbs — no blur, no
animated gradient — so it costs nothing per frame.

## Component library

`components/glass.tsx` — `GlassView`, `GlassCard`, `SectionHead`
`components/ui.tsx` — `Logo`, `Avatar`, `StatusChip`, `Badge`, `Label`,
`Divider`, `Skeleton`, `EmptyState`, `Reveal`, `PulseDot`, `PressableScale`,
`AnimatedNumber`
`components/forms.tsx` — `Field`, `TextField`, `PrimaryButton`, `Segmented`,
`ToggleRow`, `Stepper`, `CheckRow`, `InlineError`, `InlineNotice`
`components/sheet.tsx` — `GlassSheet`, `ConfirmDialog`
`components/launch.tsx` — animated launch screen
`components/hero.tsx` — ScreenHero, DetailHero, HeroAction, HeroPill, HeroStat

## Glassmorphism rules

* Real blur only where it earns the cost: the floating tab bar and the bottom
  sheet panel. Never two live blurs stacked.
* Scrims are plain translucent views; only the sheet panel blurs.
* Sheets animate transform + opacity on the UI thread and honour the OS
  reduced-motion setting.
* When blur is unavailable (low-end Android, web) the translucent background and
  1 px border still read as glass, so nothing looks broken.

## Accessibility

* Every icon-only control carries `accessibilityLabel`; switches expose
  `accessibilityState`.
* Body text sits on solid surfaces — no text over transparency below 4.5:1.
* Touch targets are at least 38–50 dp (`PrimaryButton` 50, tab slot 44).
* Animations respect `useReducedMotion()`; no animation delays a user action.
