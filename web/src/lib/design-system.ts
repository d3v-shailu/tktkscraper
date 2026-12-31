/**
 * VELTRIX Design System
 *
 * A comprehensive design system for the VELTRIX TikTok automation dashboard.
 * Based on UI/UX Pro MCP principles: glassmorphism, SaaS color palettes,
 * accessibility-first typography, and responsive layouts.
 */

// ============================================================================
// COLOR PALETTES
// ============================================================================

/**
 * Brand colors - VELTRIX Graphite & Gold palette
 * Primary: Golden orange for actions and highlights
 * Secondary: Graphite for neutral actions and data viz
 * Accent: Warm amber for warnings and highlights
 */
export const brandColors = {
  primary: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b', // Main brand color
    600: '#d97706', // Hover/active
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
    950: '#451a03',
  },
  secondary: {
    50: '#fafafa',
    100: '#f4f4f5',
    200: '#e4e4e7',
    300: '#d4d4d8',
    400: '#a1a1aa',
    500: '#71717a',
    600: '#52525b',
    700: '#3f3f46',
    800: '#27272a',
    900: '#18181b',
    950: '#09090b',
  },
  accent: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#ffb020',
    500: '#f59e0b',
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
    950: '#451a03',
  },
  success: {
    50: '#f0fdf4',
    100: '#dcfce7',
    200: '#bbf7d0',
    300: '#86efac',
    400: '#4ade80',
    500: '#22c55e',
    600: '#16a34a',
    700: '#15803d',
    800: '#166534',
    900: '#14532d',
  },
  error: {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    300: '#fca5a5',
    400: '#f87171',
    500: '#ef4444',
    600: '#dc2626',
    700: '#b91c1c',
    800: '#991b1b',
    900: '#7f1d1d',
  },
} as const;

// ============================================================================
// SEMANTIC COLOR TOKENS
// ============================================================================

/**
 * Lunar (Dark) theme - default
 * Graphite surfaces with golden orange accents (mirrors the Flutter app).
 */
export const lunarTheme = {
  // Base surfaces
  bg: '#0a0a0b',
  bgElevated: '#18181b',
  bgOverlay: '#1f1f23',

  // Surface layers
  surface: '#18181b',
  surface2: '#1f1f23',
  surface3: '#26262b',
  surfaceElevated: '#1f1f23',
  surfaceHover: '#26262b',
  surfacePressed: '#2e2e34',

  // Borders
  divider: '#222226',
  border: '#29292e',
  borderHover: '#3a3a41',
  borderFocus: '#ffb020',

  // Text
  text: '#fafafa',
  textMuted: '#a1a1aa',
  textMutedStrong: '#c6c6ce',
  textSubtle: '#71717a',
  textInverse: '#1a1205',

  // Brand
  gold: '#ffb020',
  gold2: '#f59e0b',
  goldInk: '#ffc24b',
  goldSoft: '#33260f',
  onGold: '#1a1205',
  ctaStart: '#ffc233',
  ctaEnd: '#f59e0b',

  primary: '#ffb020',
  primaryHover: '#ffc24b',
  primaryLight: '#ffc24b',
  primaryMuted: 'rgba(255, 176, 32, 0.14)',

  secondary: '#d4d4d8',
  secondaryHover: '#fafafa',
  secondaryMuted: 'rgba(212, 212, 216, 0.12)',

  accent: '#ffc24b',
  accentHover: '#ffb020',
  accentMuted: 'rgba(255, 194, 75, 0.16)',
  accent2: '#d4d4d8',
  accentViolet: '#62626b',
  accentBlue: '#7faeec',
  accentCyan: '#3f3f46',
  onAccent: '#09090b',

  ok: '#4ecb98',
  warn: '#e2a94e',
  err: '#f2737f',
  success: '#4ecb98',
  successMuted: 'rgba(78, 203, 152, 0.15)',

  error: '#f2737f',
  errorMuted: 'rgba(242, 115, 127, 0.15)',

  // Graphite accents
  navy: '#26262b',
  navy2: '#303036',
  heroStart: '#18181b',
  heroMid: '#131316',
  heroEnd: '#0a0a0b',
  chartTrack: '#232328',

  // Glassmorphism
  glassBg: 'linear-gradient(180deg, rgba(31, 31, 35, 0.86), rgba(24, 24, 27, 0.9))',
  glassStrongBg: 'rgba(24, 24, 27, 0.94)',
  glassBorder: 'rgba(255, 255, 255, 0.08)',
  glassStrongBorder: 'rgba(255, 255, 255, 0.1)',
  glassShadow: '0 8px 28px rgba(0, 0, 0, 0.28)',
  glassStrongShadow: '0 14px 38px rgba(0, 0, 0, 0.36)',
  glassInset: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',

  // Inputs
  inputBg: '#0a0a0b',
  inputHoverBg: '#18181b',
  inputFocusBg: '#18181b',

  // Buttons
  btnPrimaryBg: 'linear-gradient(180deg, #ffc233 0%, #f59e0b 100%)',
  btnPrimaryHover: '#ffc24b',
  btnSecondaryBg: 'rgba(255, 255, 255, 0.05)',
  btnSecondaryHover: 'rgba(255, 255, 255, 0.09)',
  btnGhostHover: 'rgba(255, 255, 255, 0.06)',
  btnDangerBg: 'linear-gradient(180deg, #e35b68 0%, #c43d4b 100%)',
  btnDangerBorder: 'rgba(242, 115, 127, 0.5)',
  btnDangerShadow: '0 6px 20px rgba(242, 115, 127, 0.22)',

  // Status
  online: '#4ecb98',
  offline: '#71717a',
  busy: '#ffb020',
  away: '#f2737f',

  // Charts/Visualization
  chartGrid: 'rgba(255, 255, 255, 0.04)',
  chartAxis: 'rgba(255, 255, 255, 0.16)',
  chartTooltip: '#18181b',

  // Scrollbar
  scrollbarThumb: 'rgba(255, 255, 255, 0.16)',
  scrollbarTrack: 'transparent',

  // Selection
  selection: 'rgba(255, 176, 32, 0.28)',

  // Focus ring
  focusRing: 'rgba(255, 176, 32, 0.3)',
} as const;

/**
 * Solar (Light) theme
 * Porcelain surfaces with golden orange accents and espresso ink on gold.
 */
export const solarTheme = {
  bg: '#f5f5f7',
  bgElevated: '#ffffff',
  bgOverlay: '#efeff1',

  surface: '#ffffff',
  surface2: '#efeff1',
  surface3: '#e9e9ec',
  surfaceElevated: '#ffffff',
  surfaceHover: '#f5f5f7',
  surfacePressed: '#e9e9ec',

  divider: '#ececee',
  border: '#e4e4e7',
  borderHover: '#d4d4d8',
  borderFocus: '#b45309',

  text: '#09090b',
  textMuted: '#62626b',
  textMutedStrong: '#52525b',
  textSubtle: '#8e8e96',
  textInverse: '#1c1204',

  gold: '#f59e0b',
  gold2: '#d97706',
  goldInk: '#b45309',
  goldSoft: '#fdf1dc',
  onGold: '#1c1204',
  ctaStart: '#f7a81b',
  ctaEnd: '#e37d06',

  primary: '#f59e0b',
  primaryHover: '#d97706',
  primaryLight: '#f7a81b',
  primaryMuted: 'rgba(245, 158, 11, 0.14)',

  secondary: '#3f3f46',
  secondaryHover: '#18181b',
  secondaryMuted: 'rgba(63, 63, 70, 0.1)',

  accent: '#b45309',
  accentHover: '#92400e',
  accentMuted: 'rgba(180, 83, 9, 0.12)',
  accent2: '#3f3f46',
  accentViolet: '#71717a',
  accentBlue: '#2864b0',
  accentCyan: '#d4d4d8',
  onAccent: '#ffffff',

  ok: '#16805c',
  warn: '#a16207',
  err: '#c43d4b',
  success: '#16805c',
  successMuted: 'rgba(22, 128, 92, 0.12)',

  error: '#c43d4b',
  errorMuted: 'rgba(196, 61, 75, 0.12)',

  navy: '#18181b',
  navy2: '#27272a',
  heroStart: '#ffffff',
  heroMid: '#fafafb',
  heroEnd: '#f5f5f7',
  chartTrack: '#ececee',

  glassBg: 'linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(254, 254, 255, 0.92))',
  glassStrongBg: '#ffffff',
  glassBorder: 'rgba(24, 24, 27, 0.08)',
  glassStrongBorder: 'rgba(24, 24, 27, 0.1)',
  glassShadow: '0 1px 3px rgba(9, 9, 11, 0.06), 0 4px 12px rgba(9, 9, 11, 0.07)',
  glassStrongShadow: '0 8px 28px rgba(9, 9, 11, 0.1)',
  glassInset: 'inset 0 1px 0 rgba(255, 255, 255, 0.9)',

  inputBg: '#ffffff',
  inputHoverBg: '#f5f5f7',
  inputFocusBg: '#ffffff',

  btnPrimaryBg: 'linear-gradient(180deg, #f7a81b 0%, #e37d06 100%)',
  btnPrimaryHover: '#d97706',
  btnSecondaryBg: '#efeff1',
  btnSecondaryHover: '#e9e9ec',
  btnGhostHover: '#efeff1',
  btnDangerBg: 'linear-gradient(180deg, #d14a57 0%, #b3313e 100%)',
  btnDangerBorder: 'rgba(196, 61, 75, 0.5)',
  btnDangerShadow: '0 6px 20px rgba(196, 61, 75, 0.2)',

  online: '#16805c',
  offline: '#8e8e96',
  busy: '#a16207',
  away: '#c43d4b',

  chartGrid: 'rgba(9, 9, 11, 0.05)',
  chartAxis: 'rgba(9, 9, 11, 0.12)',
  chartTooltip: '#ffffff',

  scrollbarThumb: 'rgba(9, 9, 11, 0.18)',
  scrollbarTrack: 'transparent',

  selection: 'rgba(245, 158, 11, 0.28)',

  focusRing: 'rgba(245, 158, 11, 0.35)',
} as const;

export type ThemeColors = typeof lunarTheme;

// ============================================================================
// TYPOGRAPHY
// ============================================================================

export const typography = {
  // Font families
  fontSans: 'var(--font-sans, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif)',
  fontMono: 'var(--font-mono, ui-monospace, SFMono-Regular, "Cascadia Mono", Menlo, monospace)',
  fontDisplay: 'var(--font-display, "Space Grotesk", ui-sans-serif, system-ui, sans-serif)',

  // Font sizes (rem)
  fontSize: {
    xs: '0.6875rem',    // 11px - labels, captions
    sm: '0.8125rem',    // 13px - body small
    base: '0.9375rem',  // 15px - body
    lg: '1.0625rem',    // 17px - body large
    xl: '1.25rem',      // 20px - heading 5
    '2xl': '1.5rem',    // 24px - heading 4
    '3xl': '1.875rem',  // 30px - heading 3
    '4xl': '2.25rem',   // 36px - heading 2
    '5xl': '3rem',      // 48px - heading 1
    '6xl': '3.75rem',   // 60px - display
  },

  // Font weights
  fontWeight: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },

  // Line heights
  lineHeight: {
    tight: '1.1',
    snug: '1.35',
    normal: '1.5',
    relaxed: '1.625',
    loose: '2',
  },

  // Letter spacing
  letterSpacing: {
    tighter: '-0.02em',
    tight: '-0.01em',
    normal: '0',
    wide: '0.02em',
    wider: '0.04em',
    widest: '0.1em',
    trackingWidest: '0.14em',
  },

  // Text styles (composable)
  styles: {
    display: {
      fontFamily: 'var(--font-display)',
      fontSize: '3.75rem',
      fontWeight: '700',
      lineHeight: '1.1',
      letterSpacing: '-0.02em',
    },
    h1: {
      fontFamily: 'var(--font-display)',
      fontSize: '3rem',
      fontWeight: '700',
      lineHeight: '1.1',
      letterSpacing: '-0.02em',
    },
    h2: {
      fontFamily: 'var(--font-display)',
      fontSize: '2.25rem',
      fontWeight: '600',
      lineHeight: '1.2',
      letterSpacing: '-0.01em',
    },
    h3: {
      fontFamily: 'var(--font-display)',
      fontSize: '1.875rem',
      fontWeight: '600',
      lineHeight: '1.3',
      letterSpacing: '-0.01em',
    },
    h4: {
      fontFamily: 'var(--font-display)',
      fontSize: '1.5rem',
      fontWeight: '600',
      lineHeight: '1.35',
    },
    h5: {
      fontFamily: 'var(--font-display)',
      fontSize: '1.25rem',
      fontWeight: '600',
      lineHeight: '1.4',
    },
    h6: {
      fontFamily: 'var(--font-display)',
      fontSize: '1.0625rem',
      fontWeight: '600',
      lineHeight: '1.4',
    },
    bodyLg: {
      fontSize: '1.0625rem',
      fontWeight: '400',
      lineHeight: '1.6',
    },
    body: {
      fontSize: '0.9375rem',
      fontWeight: '400',
      lineHeight: '1.6',
    },
    bodySm: {
      fontSize: '0.8125rem',
      fontWeight: '400',
      lineHeight: '1.5',
    },
    caption: {
      fontSize: '0.6875rem',
      fontWeight: '400',
      lineHeight: '1.4',
      letterSpacing: '0.02em',
    },
    overline: {
      fontSize: '0.6875rem',
      fontWeight: '600',
      lineHeight: '1.4',
      letterSpacing: '0.14em',
      textTransform: 'uppercase',
    },
    label: {
      fontSize: '0.8125rem',
      fontWeight: '500',
      lineHeight: '1.5',
    },
    code: {
      fontFamily: 'var(--font-mono)',
      fontSize: '0.8125rem',
      fontWeight: '400',
      lineHeight: '1.5',
    },
    codeLg: {
      fontFamily: 'var(--font-mono)',
      fontSize: '0.9375rem',
      fontWeight: '400',
      lineHeight: '1.5',
    },
  },
} as const;

// ============================================================================
// SPACING & LAYOUT
// ============================================================================

export const spacing = {
  // Base unit: 4px
  0: '0',
  1: '0.25rem',   // 4px
  2: '0.5rem',    // 8px
  3: '0.75rem',   // 12px
  4: '1rem',      // 16px
  5: '1.25rem',   // 20px
  6: '1.5rem',    // 24px
  7: '1.75rem',   // 28px
  8: '2rem',      // 32px
  9: '2.25rem',   // 36px
  10: '2.5rem',   // 40px
  11: '2.75rem',  // 44px
  12: '3rem',     // 48px
  14: '3.5rem',   // 56px
  16: '4rem',     // 64px
  20: '5rem',     // 80px
  24: '6rem',     // 96px
  28: '7rem',     // 112px
  32: '8rem',     // 128px

  // Semantic spacing
  space: {
    none: '0',
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem',
    '2xl': '3rem',
    '3xl': '4rem',
    '4xl': '6rem',
  },

  // Layout max widths
  maxWidth: {
    xs: '20rem',    // 320px
    sm: '24rem',    // 384px
    md: '28rem',    // 448px
    lg: '32rem',    // 512px
    xl: '36rem',    // 576px
    '2xl': '42rem', // 672px
    '3xl': '48rem', // 768px
    '4xl': '56rem', // 896px
    '5xl': '64rem', // 1024px
    '6xl': '72rem', // 1152px
    '7xl': '80rem', // 1280px
    full: '100%',
    screen: '100vw',
  },

  // Container padding
  containerPadding: {
    sm: '1rem',     // 16px
    md: '1.5rem',   // 24px
    lg: '2rem',     // 32px
    xl: '3rem',     // 48px
  },
} as const;

// ============================================================================
// BORDER RADIUS
// ============================================================================

export const borderRadius = {
  none: '0',
  xs: '0.25rem',    // 4px
  sm: '0.375rem',   // 6px
  md: '0.5rem',     // 8px
  lg: '0.75rem',    // 12px
  xl: '1rem',       // 16px
  '2xl': '1.25rem', // 20px
  '3xl': '1.5rem',  // 24px
  full: '9999px',

  // Semantic
  button: '0.75rem',
  card: '1rem',
  modal: '1.25rem',
  input: '0.75rem',
  badge: '9999px',
} as const;

// ============================================================================
// SHADOWS & ELEVATION
// ============================================================================

export const shadows = {
  // Elevation levels
  0: 'none',
  1: '0 1px 2px rgba(0, 0, 0, 0.05)',
  2: '0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06)',
  3: '0 4px 6px rgba(0, 0, 0, 0.07), 0 2px 4px rgba(0, 0, 0, 0.06)',
  4: '0 10px 15px rgba(0, 0, 0, 0.1), 0 4px 6px rgba(0, 0, 0, 0.05)',
  5: '0 20px 25px rgba(0, 0, 0, 0.1), 0 10px 10px rgba(0, 0, 0, 0.04)',
  6: '0 25px 50px rgba(0, 0, 0, 0.15)',

  // Glassmorphism shadows
  glass: '0 8px 32px rgba(0, 0, 0, 0.35)',
  glassStrong: '0 16px 48px rgba(0, 0, 0, 0.5)',
  glassHover: '0 12px 40px rgba(0, 0, 0, 0.4)',

  // Colored shadows
  primary: '0 6px 20px rgba(245, 158, 11, 0.22)',
  primaryHover: '0 8px 26px rgba(245, 158, 11, 0.3)',
  secondary: '0 6px 20px rgba(245, 158, 11, 0.18)',
  success: '0 6px 20px rgba(22, 163, 74, 0.25)',
  error: '0 6px 20px rgba(220, 38, 38, 0.25)',

  // Inset shadows
  inset: 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
  insetLight: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
  insetStrong: 'inset 0 1px 0 rgba(255, 255, 255, 0.15)',

  // Focus rings
  focus: '0 0 0 3px rgba(245, 158, 11, 0.3)',
  focusLight: '0 0 0 3px rgba(245, 158, 11, 0.26)',
} as const;

// ============================================================================
// TRANSITIONS & ANIMATIONS
// ============================================================================

export const transitions = {
  // Durations
  duration: {
    instant: '0ms',
    fast: '100ms',
    normal: '200ms',
    slow: '300ms',
    slower: '500ms',
    slowest: '700ms',
  },

  // Easings
  easing: {
    linear: 'linear',
    easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
    easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
    easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    // Custom spring-like curves
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    springGentle: 'cubic-bezier(0.25, 1.2, 0.5, 1)',
    // Expressive
    bounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
    elastic: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  },

  // Presets
  presets: {
    fast: '100ms cubic-bezier(0, 0, 0.2, 1)',
    normal: '200ms cubic-bezier(0.4, 0, 0.2, 1)',
    slow: '300ms cubic-bezier(0.4, 0, 0.2, 1)',
    spring: '300ms cubic-bezier(0.34, 1.56, 0.64, 1)',
    springGentle: '400ms cubic-bezier(0.25, 1.2, 0.5, 1)',
  },
} as const;

// ============================================================================
// Z-INDEX SCALE
// ============================================================================

export const zIndex = {
  hide: -1,
  base: 0,
  dropdown: 100,
  sticky: 200,
  fixed: 300,
  modalBackdrop: 400,
  modal: 500,
  popover: 600,
  tooltip: 700,
  toast: 800,
  max: 9999,
} as const;

// ============================================================================
// BREAKPOINTS
// ============================================================================

export const breakpoints = {
  xs: '320px',
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',

  // Media queries
  media: {
    xs: '@media (min-width: 320px)',
    sm: '@media (min-width: 640px)',
    md: '@media (min-width: 768px)',
    lg: '@media (min-width: 1024px)',
    xl: '@media (min-width: 1280px)',
    '2xl': '@media (min-width: 1536px)',
    // Max width queries
    maxXs: '@media (max-width: 319px)',
    maxSm: '@media (max-width: 639px)',
    maxMd: '@media (max-width: 767px)',
    maxLg: '@media (max-width: 1023px)',
    maxXl: '@media (max-width: 1279px)',
    max2Xl: '@media (max-width: 1535px)',
    // Reduced motion
    reducedMotion: '@media (prefers-reduced-motion: reduce)',
    // Dark/light
    dark: '@media (prefers-color-scheme: dark)',
    light: '@media (prefers-color-scheme: light)',
  },
} as const;

// ============================================================================
// COMPONENT VARIANTS
// ============================================================================

export const componentVariants = {
  // Button variants
  button: {
    primary: {
      background: 'var(--btn-primary-bg)',
      border: 'var(--btn-primary-border)',
      color: 'var(--color-on-accent)',
      boxShadow: 'var(--btn-primary-shadow)',
      _hover: {
        boxShadow: 'var(--btn-primary-hover-shadow)',
        filter: 'brightness(1.06)',
        transform: 'translateY(-1px)',
      },
      _active: {
        transform: 'translateY(0)',
        filter: 'brightness(0.98)',
      },
      _disabled: {
        opacity: 0.5,
        cursor: 'not-allowed',
      },
    },
    secondary: {
      background: 'var(--btn-soft-bg)',
      border: 'var(--color-border)',
      color: 'var(--color-text)',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
      _hover: {
        background: 'var(--btn-soft-hover-bg)',
        borderColor: 'var(--color-accent)',
        transform: 'translateY(-1px)',
      },
    },
    ghost: {
      background: 'transparent',
      border: '1px solid transparent',
      color: 'var(--color-text)',
      _hover: {
        background: 'var(--color-faint)',
        borderColor: 'var(--color-border)',
      },
    },
    outline: {
      background: 'transparent',
      border: '1px solid var(--color-border)',
      color: 'var(--color-text)',
      _hover: {
        background: 'var(--color-faint)',
        borderColor: 'var(--color-accent)',
      },
    },
    danger: {
      background: 'linear-gradient(135deg, #ef4444, #dc2626)',
      border: '1px solid rgba(239, 68, 68, 0.5)',
      color: '#ffffff',
      _hover: {
        filter: 'brightness(1.06)',
        boxShadow: '0 8px 26px rgba(220, 38, 38, 0.38)',
      },
    },
  },

  // Card variants
  card: {
    default: {
      background: 'var(--glass-bg)',
      border: '1px solid var(--glass-border)',
      boxShadow: 'var(--glass-inset), var(--glass-shadow)',
    },
    strong: {
      background: 'var(--glass-strong-bg)',
      border: '1px solid var(--glass-strong-border)',
      boxShadow: 'var(--glass-inset), var(--glass-strong-shadow)',
    },
    elevated: {
      background: 'var(--color-surface)',
      border: '1px solid var(--color-border)',
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)',
    },
    interactive: {
      background: 'var(--glass-bg)',
      border: '1px solid var(--glass-border)',
      boxShadow: 'var(--glass-inset), var(--glass-shadow)',
      transition: 'border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease',
      _hover: {
        borderColor: 'var(--color-accent)',
        boxShadow: 'var(--glass-inset), var(--glass-hover)',
        transform: 'translateY(-2px)',
      },
    },
  },

  // Input variants
  input: {
    default: {
      background: 'var(--input-bg)',
      border: '1px solid var(--color-border)',
      color: 'var(--color-text)',
      transition: 'border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease',
      _hover: {
        borderColor: 'var(--color-border)',
      },
      _focus: {
        outline: 'none',
        borderColor: 'var(--color-accent)',
        background: 'var(--input-focus-bg)',
        boxShadow: '0 0 0 3px var(--focus-ring)',
      },
      _disabled: {
        opacity: 0.5,
        cursor: 'not-allowed',
      },
    },
    search: {
      background: 'var(--input-bg)',
      border: '1px solid var(--color-border)',
      paddingLeft: '2.5rem',
      _focus: {
        borderColor: 'var(--color-accent)',
        boxShadow: '0 0 0 3px var(--focus-ring)',
      },
    },
  },

  // Badge variants
  badge: {
    default: {
      background: 'var(--color-faint)',
      color: 'var(--color-text)',
      border: '1px solid var(--color-border)',
    },
    primary: {
      background: 'var(--primary-muted)',
      color: 'var(--primary)',
      border: '1px solid var(--primary-muted)',
    },
    secondary: {
      background: 'var(--secondary-muted)',
      color: 'var(--secondary)',
      border: '1px solid var(--secondary-muted)',
    },
    success: {
      background: 'var(--success-muted)',
      color: 'var(--success)',
      border: '1px solid var(--success-muted)',
    },
    warning: {
      background: 'var(--accent-muted)',
      color: 'var(--accent)',
      border: '1px solid var(--accent-muted)',
    },
    error: {
      background: 'var(--error-muted)',
      color: 'var(--error)',
      border: '1px solid var(--error-muted)',
    },
    outline: {
      background: 'transparent',
      color: 'var(--color-muted)',
      border: '1px solid var(--color-border)',
    },
  },
} as const;

// ============================================================================
// ICONS
// ============================================================================

export const iconSizes = {
  xs: '0.75rem',    // 12px
  sm: '1rem',       // 16px
  md: '1.25rem',    // 20px
  lg: '1.5rem',     // 24px
  xl: '2rem',       // 32px
  '2xl': '2.5rem',  // 40px
} as const;

// ============================================================================
// COMPLETE DESIGN SYSTEM EXPORT
// ============================================================================

export const designSystem = {
  colors: {
    brand: brandColors,
    lunar: lunarTheme,
    solar: solarTheme,
  },
  typography,
  spacing,
  borderRadius,
  shadows,
  transitions,
  zIndex,
  breakpoints,
  componentVariants,
  iconSizes,
} as const;

export type DesignSystem = typeof designSystem;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get CSS variable name for a design token
 */
export function cssVar(path: string): string {
  return `var(--${path.replace(/\./g, '-')})`;
}

/**
 * Generate CSS custom properties from design system
 */
export function generateCSSVariables(theme: 'lunar' | 'solar' = 'lunar'): Record<string, string> {
  const colors = theme === 'lunar' ? lunarTheme : solarTheme;
  const vars: Record<string, string> = {};

  for (const [key, value] of Object.entries(colors)) {
    vars[`--${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`] = value;
  }

  // Add common aliases
  vars['--color-bg'] = colors.bg;
  vars['--color-surface'] = colors.surface;
  vars['--color-surface-elevated'] = colors.surfaceElevated;
  vars['--color-border'] = colors.border;
  vars['--color-text'] = colors.text;
  vars['--color-text-muted'] = colors.textMuted;
  vars['--color-primary'] = colors.primary;
  vars['--color-secondary'] = colors.secondary;
  vars['--color-accent'] = colors.accent;
  vars['--color-success'] = colors.success;
  vars['--color-error'] = colors.error;

  return vars;
}

/**
 * Get theme-aware color value
 */
export function getColor(colorKey: keyof typeof lunarTheme, theme: 'lunar' | 'solar' = 'lunar'): string {
  return theme === 'lunar' ? lunarTheme[colorKey] : solarTheme[colorKey];
}

export default designSystem;
