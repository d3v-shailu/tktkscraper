"use client";

/** Solar / Lunar theme for the web app: React context + [data-theme] on <html>,
 *  persisted to localStorage. globals.css holds the palettes. */

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export type ThemeMode = "solar" | "lunar";
const KEY = "reelflow-theme";

interface ThemeCtx {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  toggle: () => void;
}

const Ctx = createContext<ThemeCtx>({ mode: "lunar", setMode: () => {}, toggle: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("lunar");

  useEffect(() => {
    const stored = window.localStorage.getItem(KEY);
    if (stored === "solar" || stored === "lunar") setModeState(stored);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
    window.localStorage.setItem(KEY, mode);
  }, [mode]);

  const setMode = useCallback((m: ThemeMode) => setModeState(m), []);
  const toggle = useCallback(() => setModeState((m) => (m === "solar" ? "lunar" : "solar")), []);

  return <Ctx.Provider value={{ mode, setMode, toggle }}>{children}</Ctx.Provider>;
}

export function useTheme() {
  return useContext(Ctx);
}

/** Sun/moon toggle with a little rotation-crossfade. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { mode, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={mode === "solar" ? "Switch to Lunar (dark) mode" : "Switch to Solar (light) mode"}
      className={`grid h-10 w-10 place-items-center rounded-lg border border-border text-muted transition-colors hover:border-accent/50 hover:text-text ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={mode}
          initial={{ rotate: -90, opacity: 0, scale: 0.6 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 90, opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.18 }}
          className="grid place-items-center"
        >
          {mode === "solar" ? <Moon size={15} /> : <Sun size={15} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
