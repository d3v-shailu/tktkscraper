/** Glassmorphism component system — performance-conscious.
 *
 *  Real blur only where it earns its cost (tab bar, headers, sheets); every
 *  glass surface keeps a translucent fallback so unsupported/low-end Android
 *  devices still render a coherent frosted look. Never stack multiple live
 *  blurs on one screen. */

import { BlurView } from "expo-blur";
import { type ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme, radius } from "@/lib/theme";

/** Frosted surface. On Android expo-blur's default method is the cheap
 *  tint-only path; the translucent recipe carries the glass look either way. */
export function GlassView({
  children,
  style,
  intensity,
  radius: r,
  overlay = true,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  radius?: number;
  /** Render children above the blur layer. */
  overlay?: boolean;
}) {
  const t = useTheme().palette;
  return (
    <View
      style={[
        {
          borderRadius: r ?? radius.l,
          overflow: "hidden",
          borderWidth: 1,
          backgroundColor: t.glassBg,
          borderColor: t.glassBorder,
        },
        style,
      ]}
    >
      <BlurView intensity={intensity ?? t.blurIntensity} tint={t.glassTint} style={StyleSheet.absoluteFill} />
      {overlay ? <View style={styles.content}>{children}</View> : children}
    </View>
  );
}

/** Elevated glass card — the standard content container. */
export function GlassCard({
  children,
  style,
  padding = 16,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
}) {
  const t = useTheme().palette;
  return (
    <GlassView
      radius={radius.m}
      style={[
        { padding },
        t.mode === "atlas"
          ? { shadowColor: t.shadow, shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1 }
          : null,
        style,
      ]}
    >
      {children}
    </GlassView>
  );
}

/** Section header row: accent tick + title, optional trailing control. */
export function SectionHead({ title, right }: { title: string; right?: ReactNode }) {
  const t = useTheme().palette;
  return (
    <View style={styles.sectionHead}>
      <View style={styles.sectionHeadLeft}>
        <View style={[styles.sectionAccent, { backgroundColor: t.accent }]} />
        <Text style={{ color: t.text, fontSize: 15, fontWeight: "700", letterSpacing: -0.2 }}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sectionHeadLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionAccent: { width: 4, height: 16, borderRadius: 2 },
});
