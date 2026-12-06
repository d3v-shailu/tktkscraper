/** ReelFlow mobile themes — Solar (light) & Lunar (dark).
 *  Palette: violet + teal accents on warm paper / deep space. */

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";

export interface Palette {
  mode: "solar" | "lunar";
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  accent3: string;
  ok: string;
  warn: string;
  err: string;
  like: string;
  /* shadows read differently per mode */
  shadow: string;
  shadowOpacity: number;
}

export const SOLAR: Palette = {
  mode: "solar",
  bg: "#F7F5F0",
  surface: "#FFFFFF",
  surface2: "#F0EDE6",
  border: "#E4E0D5",
  text: "#1B1826",
  muted: "#6E6A80",
  accent: "#6D4AFF",
  accent2: "#0FA3A0",
  accent3: "#2E7CF6",
  ok: "#1FA45B",
  warn: "#D97706",
  err: "#DC3B41",
  like: "#FD3A5C",
  shadow: "#3B3355",
  shadowOpacity: 0.08,
};

export const LUNAR: Palette = {
  mode: "lunar",
  bg: "#0C0B12",
  surface: "#16151F",
  surface2: "#1E1D2A",
  border: "#2A2938",
  text: "#F4F2FA",
  muted: "#9B97AC",
  accent: "#9B8CFF",
  accent2: "#2DD4BF",
  accent3: "#5FA8FF",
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

const Ctx = createContext<ThemeCtx>({ palette: LUNAR, mode: "lunar", setMode: () => {}, toggle: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>("lunar");

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((v) => {
        if (v === "solar" || v === "lunar") setModeState(v);
      })
      .catch(() => {});
  }, []);

  const value = useMemo<ThemeCtx>(
    () => ({
      palette: mode === "solar" ? SOLAR : LUNAR,
      mode,
      setMode: (m) => {
        setModeState(m);
        SecureStore.setItemAsync(KEY, m).catch(() => {});
      },
      toggle: () => undefined, // replaced below via closure over setMode
    }),
    [mode],
  );

  // toggle needs the current mode — build it outside useMemo for freshness
  value.toggle = () => value.setMode(mode === "solar" ? "lunar" : "solar");

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() {
  return useContext(Ctx);
}

export const TAGLINE = "Your content, on autopilot.";
export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radius = { s: 10, m: 14, l: 20 } as const;
