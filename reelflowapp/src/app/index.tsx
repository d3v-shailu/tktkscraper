import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { getSessionEmail } from "@/lib/api";
import { hasSeenOnboarding, useBoot } from "@/lib/boot";
import { useTheme } from "@/lib/theme";

type Destination = "onboarding" | "welcome";

/**
 * Route gate.
 *
 * Cold launch always resolves to the product landing page first — the user
 * explicitly chooses "Open Dashboard" or "Get Started" there. Only a
 * never-onboarded install is sent straight to onboarding. Sessions are
 * restored here (not discarded), so authenticated users never see login again
 * and the landing page shows "Open Dashboard".
 */
export default function Gate() {
  const { palette } = useTheme();
  const { setReady } = useBoot();
  const [target, setTarget] = useState<Destination | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [, onboarded] = await Promise.all([
        getSessionEmail().catch(() => null),
        hasSeenOnboarding().catch(() => true),
      ]);
      if (cancelled) return;
      setTarget(onboarded ? "welcome" : "onboarding");
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [setReady]);

  if (!target) return <View style={[styles.fill, { backgroundColor: palette.bg }]} />;
  if (target === "onboarding") return <Redirect href="/onboarding" />;
  return <Redirect href="/welcome" />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
