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
  surface2: "#F1F4F8",
  border: "#E2E8F0",
  glassBg: "rgba(255, 255, 255, 0.78)",
  glassBorder: "rgba(226, 232, 240, 0.9)",
  glassTint: "light",
  blurIntensity: 44,
  text: "#101828",
  muted: "#64748B",
  faint: "#94A3B8",
  accent: "#D4143D",
  accent2: "#B81034",
  accent3: "#2563EB",
  ok: "#16A34A",
  warn: "#D97706",
  err: "#DC2626",
  like: "#D4143D",
  shadow: "#08132D",
  shadowOpacity: 0.07,
};

export const ECLIPSE: Palette = {
  mode: "eclipse",
  bg: "#080D18",
  surface: "#111827",
  surface2: "#182235",
  border: "#263247",
  glassBg: "rgba(17, 24, 39, 0.72)",
  glassBorder: "rgba(38, 50, 71, 0.9)",
  glassTint: "dark",
  blurIntensity: 52,
  text: "#F8FAFC",
  muted: "#A5B4C8",
  faint: "#64748B",
  accent: "#F04460",
  accent2: "#D4143D",
  accent3: "#60A5FA",
  ok: "#34D399",
  warn: "#FBBF24",
  err: "#F87171",
  like: "#F04460",
  shadow: "#000000",
  shadowOpacity: 0.5,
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

/** Type scale — screen titles, section heads, body, captions, data. */
export const type = {
  title: { fontSize: 26, fontWeight: "700" as const, letterSpacing: -0.5 },
  section: { fontSize: 15, fontWeight: "700" as const, letterSpacing: -0.2 },
  body: { fontSize: 14, fontWeight: "500" as const },
  caption: { fontSize: 12, fontWeight: "400" as const },
  label: { fontSize: 10, fontWeight: "600" as const, letterSpacing: 1.6, textTransform: "uppercase" as const },
  data: { fontSize: 24, fontWeight: "800" as const, letterSpacing: -0.6, fontVariant: ["tabular-nums"] as never },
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
