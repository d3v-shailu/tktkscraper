/** Gradient hero headers.
 *
 *  Every top-level screen opens with a saturated brand band (accent → accent2)
 *  that bleeds under the status bar, with the screen title, an optional action
 *  and floating white cards. This is the "premium fintech" look — bold colour on
 *  top, calm neutral content below — and it replaces the flat grey titles the
 *  app had before. */

import { LinearGradient } from "expo-linear-gradient";
import { type ReactNode } from "react";
import { ArrowLeft } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { font, radius, spacing, useTheme } from "@/lib/theme";

export function ScreenHero({
  title,
  subtitle,
  eyebrow,
  right,
  children,
  style,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  right?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme().palette;
  const insets = useSafeAreaInsets();
  const gradient: [string, string] =
    t.mode === "atlas" ? ["#08132D", "#17294F"] : ["#0A1224", "#16233F"];

  return (
    <LinearGradient
      colors={gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.hero,
        { paddingTop: insets.top + spacing.m, borderColor: `${t.accent2}33` },
        style,
      ]}
    >
      {/* decorative depth — pure decoration, no blur cost */}
      <View pointerEvents="none" style={[styles.orb, styles.orbA]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbB]} />

      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>

      {children ? <View style={styles.body}>{children}</View> : null}
    </LinearGradient>
  );
}

/** Frosted round icon/action button sized for the hero band. */
export function HeroAction({
  children,
  onPress,
  label,
}: {
  children: ReactNode;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.action, { opacity: pressed ? 0.8 : 1 }]}
    >
      {children}
    </Pressable>
  );
}

/** White pill CTA for the hero (primary action of the screen). */
export function HeroPill({
  label,
  onPress,
  icon,
}: {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.pill, { opacity: pressed ? 0.9 : 1 }]}
    >
      {icon}
      <Text style={styles.pillText}>{label}</Text>
    </Pressable>
  );
}

/** Translucent stat tile designed to sit on the gradient. */
export function HeroStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, tone ? { color: tone } : null]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** Compact gradient bar for pushed screens (back arrow + title). */
export function DetailHero({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  right?: ReactNode;
}) {
  const t = useTheme().palette;
  const insets = useSafeAreaInsets();
  const gradient: [string, string] =
    t.mode === "atlas" ? ["#08132D", "#17294F"] : ["#0A1224", "#16233F"];

  return (
    <LinearGradient
      colors={gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.detailHero, { paddingTop: insets.top + spacing.s }]}
    >
      <View pointerEvents="none" style={[styles.orb, styles.orbA]} />
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
        style={styles.back}
      >
        <ArrowLeft size={17} color="#FFFFFF" />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={styles.detailTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.detailSub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </LinearGradient>
  );
}

/** Compact screen header for tab screens: title, subtitle and actions on the
 *  surface colour with a hairline divider. No gradient band — the dashboard
 *  stays calm and content gets the vertical space. */
export function CompactHeader({
  title,
  subtitle,
  actions,
  below,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  below?: ReactNode;
}) {
  const t = useTheme().palette;
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.compact,
        { paddingTop: insets.top + spacing.s, backgroundColor: t.surface, borderBottomColor: t.border },
      ]}
    >
      <View style={styles.compactRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.compactTitle, { color: t.text }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.compactSub, { color: t.muted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {actions ? <View style={styles.compactActions}>{actions}</View> : null}
      </View>
      {below}
    </View>
  );
}

/** Square icon button used in compact headers. */
export function HeaderIcon({
  children,
  onPress,
  label,
}: {
  children: ReactNode;
  onPress: () => void;
  label: string;
}) {
  const t = useTheme().palette;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.headIcon,
        {
          backgroundColor: t.surface2,
          borderColor: t.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.l,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    borderBottomWidth: 0,
    overflow: "hidden",
  },
  detailHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.m,
    paddingHorizontal: spacing.l,
    paddingBottom: spacing.m,
    borderBottomLeftRadius: radius.l,
    borderBottomRightRadius: radius.l,
    overflow: "hidden",
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
  },
  detailTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "700", letterSpacing: -0.3 , fontFamily: font.regular },
  detailSub: { color: "rgba(255,255,255,0.82)", fontSize: 11.5, marginTop: 2 , fontFamily: font.regular },
  compact: {
    paddingHorizontal: spacing.l,
    paddingBottom: spacing.s,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  compactRow: { flexDirection: "row", alignItems: "center", gap: spacing.s },
  compactTitle: { fontSize: 20, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.4 },
  compactSub: { fontSize: 11.5, marginTop: 2 , fontFamily: font.regular },
  compactActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  headIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  orb: { position: "absolute", backgroundColor: "#FFFFFF" },
  orbA: { width: 200, height: 200, borderRadius: 100, opacity: 0.05, top: -80, right: -50 },
  orbB: { width: 110, height: 110, borderRadius: 55, opacity: 0.04, bottom: -44, left: -26 },
  topRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.m },
  eyebrow: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 10.5,
    fontWeight: "600", fontFamily: font.semiBold,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: { color: "#FFFFFF", fontSize: 24, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.5, lineHeight: 30 },
  subtitle: { color: "rgba(255,255,255,0.82)", fontSize: 12.5, marginTop: 4, lineHeight: 18 , fontFamily: font.regular },
  right: { flexDirection: "row", alignItems: "center", gap: spacing.s, paddingTop: 2 },
  body: { marginTop: spacing.l },
  action: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
  },
  pillText: { color: "#08132D", fontSize: 12.5, fontWeight: "700", fontFamily: font.bold, letterSpacing: 0.1 },
  stat: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.s,
    backgroundColor: "rgba(255,255,255,0.10)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    gap: 2,
  },
  statValue: { color: "#FFFFFF", fontSize: 19, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.3 },
  statLabel: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 10,
    fontWeight: "600", fontFamily: font.semiBold,
    letterSpacing: 0.3,
  },
});
