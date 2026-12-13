/** VELTRIX mobile design tokens — Atlas (light, default) & Eclipse (dark).
 *
 *  Single source of truth for colour, spacing, radii, typography, blur and
 *  animation timing. Screens read tokens from here; nothing hardcodes hex
 *  values. Light-first per the design brief, dark mode fully supported. */

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { storage } from "./storage";

export interface Palette {
  mode: "atlas" | "eclipse";
  /* surfaces */
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  navy: string;
  border: string;
  /* glass recipes */
  glassBg: string;
  glassBorder: string;
  glassTint: "light" | "dark";
  blurIntensity: number;
  /* text */
  text: string;
  muted: string;
  faint: string;
  /* accents */
  accent: string;
  accent2: string;
  accent3: string;
  ok: string;
  warn: string;
  err: string;
  like: string;
  /* shadows */
  shadow: string;
  shadowOpacity: number;
}

export const ATLAS: Palette = {
  mode: "atlas",
  bg: "#F7F8FA",
  surface: "#FFFFFF",
  surface2: "#F0F2F5",
  surface3: "#EAECF0",
  navy: "#08132D",
  border: "#E4E7EC",
  glassBg: "rgba(255, 255, 255, 0.82)",
  glassBorder: "rgba(228, 231, 236, 0.9)",
  glassTint: "light",
  blurIntensity: 40,
  text: "#101828",
  muted: "#667085",
  faint: "#98A2B3",
  accent: "#D4143D",
  accent2: "#B81034",
  accent3: "#2563EB",
  ok: "#15803D",
  warn: "#B45309",
  err: "#DC2626",
  like: "#D4143D",
  shadow: "#08132D",
  shadowOpacity: 0.06,
};

export const ECLIPSE: Palette = {
  mode: "eclipse",
  bg: "#090E19",
  surface: "#111827",
  surface2: "#182233",
  surface3: "#1C2638",
  navy: "#0A1224",
  border: "#263247",
  glassBg: "rgba(17, 24, 39, 0.78)",
  glassBorder: "rgba(38, 50, 71, 0.9)",
  glassTint: "dark",
  blurIntensity: 48,
  text: "#F8FAFC",
  muted: "#A5B4C8",
  faint: "#8492A6",
  accent: "#F04460",
  accent2: "#D4143D",
  accent3: "#60A5FA",
  ok: "#34D399",
  warn: "#FBBF24",
  err: "#F87171",
  like: "#F04460",
  shadow: "#000000",
  shadowOpacity: 0.45,
};

export type Mode = Palette["mode"];
const KEY = "reelflow.theme.mode";

interface ThemeCtx {
  palette: Palette;
  mode: Mode;
  setMode: (m: Mode) => void;
  toggle: () => void;
}

const Ctx = createContext<ThemeCtx>({ palette: ATLAS, mode: "atlas", setMode: () => {}, toggle: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>("atlas");

  useEffect(() => {
    storage.getItem(KEY)
      .then((v) => {
        if (v === "atlas" || v === "eclipse" || v === "solar" || v === "lunar") {
          setModeState(v === "atlas" || v === "solar" ? "atlas" : "eclipse");
        }
      })
      .catch(() => {});
  }, []);

  const value = useMemo<ThemeCtx>(
    () => ({
      palette: mode === "atlas" ? ATLAS : ECLIPSE,
      mode,
      setMode: (m) => {
        setModeState(m);
        void storage.setItem(KEY, m);
      },
      toggle: () => undefined,
    }),
    [mode],
  );

  value.toggle = () => value.setMode(mode === "atlas" ? "eclipse" : "atlas");

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() {
  return useContext(Ctx);
}

export const TAGLINE = "Automate. Publish. Amplify.";

/** 4-based spacing scale (4…48). */
export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

/** Corner radii 12–28 by component size. */
export const radius = { s: 12, m: 16, l: 20, xl: 28 } as const;

/** Manrope is the single UI font (400/500/600/700 — never 800/900). */
export const font = {
  regular: "Manrope_400Regular",
  medium: "Manrope_500Medium",
  semiBold: "Manrope_600SemiBold",
  bold: "Manrope_700Bold",
} as const;

/** Type scale — every screen text should come from here, not ad-hoc styles. */
export const type = {
  hero: { fontFamily: font.bold, fontSize: 34, lineHeight: 42, letterSpacing: -0.8 },
  title: { fontFamily: font.bold, fontSize: 25, lineHeight: 32, letterSpacing: -0.4 },
  section: { fontFamily: font.semiBold, fontSize: 18, lineHeight: 25, letterSpacing: -0.2 },
  cardTitle: { fontFamily: font.semiBold, fontSize: 15, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 14, lineHeight: 21 },
  support: { fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
  caption: { fontFamily: font.medium, fontSize: 12, lineHeight: 17 },
  button: { fontFamily: font.semiBold, fontSize: 14, lineHeight: 20 },
  navLabel: { fontFamily: font.medium, fontSize: 11, lineHeight: 15 },
  metric: { fontFamily: font.bold, fontSize: 28, lineHeight: 35, letterSpacing: -0.5, fontVariant: ["tabular-nums"] as never },
  metricLabel: { fontFamily: font.medium, fontSize: 13, lineHeight: 19 },
  label: { fontFamily: font.medium, fontSize: 11, lineHeight: 15, letterSpacing: 0.6, textTransform: "uppercase" as const },
};

/** Motion: short, purposeful. UI-thread only (transforms + opacity). */
export const motion = {
  fast: 140,
  base: 220,
  slow: 320,
  spring: { damping: 18, stiffness: 260 },
} as const;

/** Legacy aliases kept so older imports keep compiling. */
export const BRAND_NAME = "VELTRIX";
export const BRAND_NAVY = "#08132D";
export const SOLAR = ATLAS;
export const LUNAR = ECLIPSE;
