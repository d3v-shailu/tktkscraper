/** Boot state shared by the root shell (animated launch screen) and the route
 *  gate. The gate flips `ready` as soon as it knows where to send the user, so
 *  the launch overlay never introduces an artificial delay. */

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { storage } from "./storage";

interface BootCtx {
  ready: boolean;
  setReady: (value: boolean) => void;
}

const Ctx = createContext<BootCtx>({ ready: false, setReady: () => {} });

export function BootProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const value = useMemo(() => ({ ready, setReady }), [ready]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBoot(): BootCtx {
  return useContext(Ctx);
}

const ONBOARDING_KEY = "reelflow.onboarded";

export async function hasSeenOnboarding(): Promise<boolean> {
  const value = await storage.getItem(ONBOARDING_KEY);
  return value === "1";
}

export async function markOnboarded(): Promise<void> {
  await storage.setItem(ONBOARDING_KEY, "1");
}
