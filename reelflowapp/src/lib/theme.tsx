/** ReelFlow mobile design tokens — Atlas (light, default) & Eclipse (dark).
 *
 *  Single source of truth for colour, spacing, radii, typography, blur and
 *  animation timing. Screens read tokens from here; nothing hardcodes hex
 *  values. Light-first per the design brief, dark mode fully supported. */

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";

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
  bg: "#F5F7FB",
  surface: "#FFFFFF",
  surface2: "#EEF2F7",
  border: "#E2E8F0",
  glassBg: "rgba(255, 255, 255, 0.72)",
  glassBorder: "rgba(226, 232, 240, 0.9)",
  glassTint: "light",
  blurIntensity: 48,
  text: "#172033",
  muted: "#64748B",
  faint: "#94A3B8",
  accent: "#6366F1",
  accent2: "#818CF8",
  accent3: "#0EA5E9",
  ok: "#16A34A",
  warn: "#D97706",
  err: "#DC2626",
  like: "#FD3A5C",
  shadow: "#172033",
  shadowOpacity: 0.06,
};

export const ECLIPSE: Palette = {
  mode: "eclipse",
  bg: "#0C0B12",
  surface: "#16151F",
  surface2: "#1E1D2A",
  border: "#2A2938",
  glassBg: "rgba(22, 21, 31, 0.68)",
  glassBorder: "rgba(255, 255, 255, 0.08)",
  glassTint: "dark",
  blurIntensity: 56,
  text: "#F4F2FA",
  muted: "#9B97AC",
  faint: "#5C5870",
  accent: "#818CF8",
  accent2: "#A5B4FC",
  accent3: "#38BDF8",
  ok: "#34D399",
  warn: "#FBBF24",
  err: "#F87171",
  like: "#FD3A5C",
  shadow: "#000000",
  shadowOpacity: 0.4,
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
    SecureStore.getItemAsync(KEY)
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
        SecureStore.setItemAsync(KEY, m).catch(() => {});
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

export const TAGLINE = "Your content, on autopilot.";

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
export const SOLAR = ATLAS;
export const LUNAR = ECLIPSE;
