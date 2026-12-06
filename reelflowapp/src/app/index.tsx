import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { getSessionEmail } from "@/lib/api";
import { useTheme } from "@/lib/theme";

/** Auth gate: session → tabs, no session → login. */
export default function Gate() {
  const { palette } = useTheme();
  const [state, setState] = useState<"checking" | "in" | "out">("checking");

  useEffect(() => {
    getSessionEmail()
      .then((email) => setState(email ? "in" : "out"))
      .catch(() => setState("out"));
  }, []);

  if (state === "checking") {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }
  if (state === "in") return <Redirect href="/(tabs)" />;
  return <Redirect href="/login" />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
