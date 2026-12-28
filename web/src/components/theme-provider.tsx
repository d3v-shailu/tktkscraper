"use client";

/** Solar / Lunar theme for the web app: React context + [data-theme] on <html>,
 *  persisted to localStorage. globals.css holds the palettes. */

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export type ThemeMode = "solar" | "lunar" | "system";
const KEY = "reelflow-theme";

interface ThemeCtx {
  mode: ThemeMode;
  resolvedMode: Exclude<ThemeMode, "system">;
  setMode: (m: ThemeMode) => void;
  toggle: () => void;
}

const Ctx = createContext<ThemeCtx>({
  mode: "system",
  resolvedMode: "lunar",
  setMode: () => {},
  toggle: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [systemMode, setSystemMode] = useState<Exclude<ThemeMode, "system">>("lunar");

  useEffect(() => {
    const stored = window.localStorage.getItem(KEY);
    if (stored === "solar" || stored === "lunar" || stored === "system") setModeState(stored);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const syncSystemMode = () => setSystemMode(media.matches ? "lunar" : "solar");
    syncSystemMode();
    media.addEventListener("change", syncSystemMode);
    return () => media.removeEventListener("change", syncSystemMode);
  }, []);

  const resolvedMode = mode === "system" ? systemMode : mode;

  useEffect(() => {
    const activeMode = mode === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches ? "lunar" : "solar"
      : resolvedMode;
    document.documentElement.dataset.theme = activeMode;
    window.localStorage.setItem(KEY, mode);
  }, [mode, resolvedMode]);

  const setMode = useCallback((m: ThemeMode) => setModeState(m), []);
  const toggle = useCallback(
    () => setModeState((m) => (m === "system" ? "solar" : m === "solar" ? "lunar" : "system")),
    [],
  );

  return <Ctx.Provider value={{ mode, resolvedMode, setMode, toggle }}>{children}</Ctx.Provider>;
}

export function useTheme() {
  return useContext(Ctx);
}

/** Sun/moon toggle with a little rotation-crossfade. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { mode, resolvedMode, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Appearance: ${mode === "system" ? "system" : mode === "solar" ? "light" : "dark"}. Activate to change.`}
      title={`Appearance: ${mode === "system" ? "System" : mode === "solar" ? "Light" : "Dark"}`}
      className={`grid h-10 w-10 place-items-center rounded-lg border border-border text-muted transition-colors hover:border-accent/50 hover:text-text ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={resolvedMode}
          initial={{ rotate: -90, opacity: 0, scale: 0.6 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 90, opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.18 }}
          className="grid place-items-center"
        >
          {resolvedMode === "solar" ? <Moon size={15} /> : <Sun size={15} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
