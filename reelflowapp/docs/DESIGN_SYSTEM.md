# Design System

All tokens live in `src/lib/theme.tsx`; screens never hardcode colours, radii or
timings.

## Palette — light-first "Atlas", dark "Eclipse" (VELTRIX)

| Token | Light | Dark |
| --- | --- | --- |
| bg | #F7F8FA | #080D18 |
| surface | #FFFFFF | #111827 |
| surface2 | #F1F4F8 | #182235 |
| border | #E2E8F0 | #263247 |
| text | #101828 | #F8FAFC |
| muted | #64748B | #A5B4C8 |
| faint | #94A3B8 | #64748B |
| accent | #D4143D | #F04460 |
| accent2 (pressed) | #B81034 | #D4143D |
| accent3 (info) | #2563EB | #60A5FA |
| ok | #16A34A | #34D399 |
| warn | #D97706 | #FBBF24 |
| err | #DC2626 | #F87171 |

Brand navy `#08132D` is used for the app bar/drawer contrast and the logo tile;
the crimson `#D4143D` is the single accent. Purple gradients are gone.

## Scales

* Spacing 4-based: `spacing.xs` 4, `s` 8, `m` 12, `l` 16, `xl` 24, `xxl` 32,
  `xxxl` 48.
* Radius: `s` 12, `m` 16, `l` 20, `xl` 28.
* Type: `type.title`, `.section`, `.body`, `.caption`, `.label`, `.data`.
* Motion: 140 / 220 / 320 ms with a shared spring `{ damping: 18, stiffness: 260 }`.

## Headers (`components/hero.tsx`)

Screens use one of three header treatments:

* `CompactHeader` — tab screens. Surface colour, hairline divider, 20 px title,
  subtitle and up to two `HeaderIcon` actions. No gradient band: content keeps the
  vertical space.
* `DetailHero` — pushed screens. Navy band (`#08132D → #17294F`) with a back
  circle, title and subtitle, so navigation is always obvious.
* `ScreenHero`/`HeroPill`/`HeroStat` — kept for the authentication and onboarding
  surfaces where a single branded band is appropriate.

All three are static colours — no blur, no animated gradient, nothing that costs a
frame during scroll.

## Component library

`components/glass.tsx` — `GlassView`, `GlassCard`, `SectionHead`
`components/ui.tsx` — `Logo`, `Avatar`, `StatusChip`, `Badge`, `Label`,
`Divider`, `Skeleton`, `EmptyState`, `Reveal`, `PulseDot`, `PressableScale`,
`AnimatedNumber`
`components/forms.tsx` — `Field`, `TextField`, `PrimaryButton`, `Segmented`,
`ToggleRow`, `Stepper`, `CheckRow`, `InlineError`, `InlineNotice`
`components/sheet.tsx` — `GlassSheet`, `ConfirmDialog`
`components/launch.tsx` — animated launch screen
`components/hero.tsx` — CompactHeader, HeaderIcon, DetailHero, ScreenHero, HeroPill, HeroStat
`components/drawer.tsx` — left navigation drawer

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
