import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { getSessionEmail } from "@/lib/api";
import { hasSeenOnboarding, useBoot } from "@/lib/boot";
import { useTheme } from "@/lib/theme";

type Destination = "onboarding" | "login" | "app";

/** Route gate. Resolves session + first-run flag, then hands control to the
 *  right destination and releases the animated launch screen. */
export default function Gate() {
  const { palette } = useTheme();
  const { setReady } = useBoot();
  const [target, setTarget] = useState<Destination | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [email, onboarded] = await Promise.all([
        getSessionEmail().catch(() => null),
        hasSeenOnboarding().catch(() => true),
      ]);
      if (cancelled) return;
      setTarget(email ? "app" : onboarded ? "login" : "onboarding");
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [setReady]);

  if (!target) return <View style={[styles.fill, { backgroundColor: palette.bg }]} />;
  if (target === "onboarding") return <Redirect href="/onboarding" />;
  if (target === "login") return <Redirect href="/login" />;
  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
