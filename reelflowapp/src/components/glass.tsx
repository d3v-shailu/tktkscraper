/** Surface system — three intentional surface types, nothing else.
 *
 *  TYPE A Surface   solid theme surface, 1dp border, radius 13 (cards)
 *  TYPE B Row       transparent flat row with an optional divider (lists)
 *  TYPE C Featured  restrained brand surface for the few hero moments
 *
 *  Blur is reserved for chrome that floats over content: the tab bar, the
 *  drawer, bottom sheets and modals. Cards never blur and never nest a second
 *  background inside themselves — the "white box inside grey box" defect came
 *  from translucent blur layers stacked over surfaces, which this file no
 *  longer produces. */

import { BlurView } from "expo-blur";
import { type ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { font, spacing, useTheme } from "@/lib/theme";

/** TYPE A — the standard surface. One background, one border, no elevation. */
export function Surface({
  children,
  style,
  padding = 0,
  tone = "surface",
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
  tone?: "surface" | "subtle" | "accent" | "navy";
}) {
  const t = useTheme().palette;
  const bg =
    tone === "subtle"
      ? t.surface2
      : tone === "accent"
        ? `${t.accent}0D`
        : tone === "navy"
          ? t.navy
          : t.surface;
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderWidth: tone === "navy" ? 0 : 1,
          borderColor: tone === "accent" ? `${t.accent}26` : t.border,
          borderRadius: 13,
        },
        padding ? { padding } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Card = Surface with the standard internal padding. */
export function Card({
  children,
  style,
  padding = 14,
  tone = "surface",
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
  tone?: "surface" | "subtle" | "accent" | "navy";
}) {
  return (
    <Surface tone={tone} padding={padding} style={style}>
      {children}
    </Surface>
  );
}

/** Backwards-compatible name used across screens. */
export const GlassCard = Card;

/** TYPE B — flat list row: transparent, divider handled by the caller. */
export function FlatRow({
  children,
  style,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.row, style]}>{children}</View>;
}

/** Blur chrome — floating surfaces only. */
export function GlassView({
  children,
  style,
  intensity,
  radius: r,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  radius?: number;
}) {
  const t = useTheme().palette;
  return (
    <View
      style={[
        {
          borderRadius: r ?? 16,
          overflow: "hidden",
          borderWidth: 1,
          backgroundColor: t.glassBg,
          borderColor: t.glassBorder,
        },
        style,
      ]}
    >
      <BlurView intensity={intensity ?? t.blurIntensity} tint={t.glassTint} style={StyleSheet.absoluteFill} />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

/** Section heading: plain typographic, no decorative tick strip. */
export function SectionHead({ title, right }: { title: string; right?: ReactNode }) {
  const t = useTheme().palette;
  return (
    <View style={styles.sectionHead}>
      <Text style={[styles.sectionTitle, { color: t.text }]}>{title}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1 },
  row: { backgroundColor: "transparent" },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
    paddingVertical: 8,
    minHeight: 32,
  },
  sectionTitle: { fontSize: 16, fontWeight: "600", fontFamily: font.semiBold, lineHeight: 22 },
});
