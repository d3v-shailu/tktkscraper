/** VELTRIX mobile UI kit — theme-aware (Solar/Lunar), Instagram/Facebook-flavoured.
 *  Panels, avatars with gradient story rings, like button, reveals, chips. */

import { type LucideProps } from "lucide-react-native";
import { forwardRef, useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Polygon, Rect } from "react-native-svg";
import { useTheme, spacing, type Palette } from "@/lib/theme";

/* ------------------------------------------------------------------ logo -- */

export function Logo({ size = 40, glow = false }: { size?: number; glow?: boolean }) {
  const { palette: t } = useTheme();
  const navy = t.mode === "atlas" ? "#08132D" : "#F8FAFC";
  const crimson = t.accent;
  return (
    <View
      style={[
        styles.logoWrap,
        glow && {
          shadowColor: crimson,
          shadowOpacity: 0.28,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 2 },
          elevation: 4,
        },
        {
          width: size,
          height: size,
          borderRadius: size * 0.26,
          backgroundColor: t.mode === "atlas" ? "#08132D" : "#111827",
          borderColor: t.border,
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 40 40">
        {/* VELTRIX mark — a "V" cut from the brand block with a playback notch */}
        <Polygon points="10,12 16,12 20,24 24,12 30,12 22.5,30 17.5,30" fill="#FFFFFF" />
        <Polygon points="23.5,16.5 31,20.5 23.5,24.5" fill={crimson} />
        <Rect x="10" y="33" width="20" height="2.6" rx="1.3" fill={crimson} opacity={0.9} />
        <Rect x="10" y="6" width="7" height="2.2" rx="1.1" fill="#FFFFFF" opacity={0.55} />
        <Rect x="19" y="6" width="11" height="2.2" rx="1.1" fill={crimson} opacity={0.85} />
        <Rect x="20" y="0" width="0" height="0" fill={navy} />
      </Svg>
    </View>
  );
}

/* -------------------------------------------------------------- entrance -- */

export function Reveal({
  children,
  delay = 0,
  y = 18,
  style,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
  }, [delay, t]);
  const anim = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (1 - t.value) * y }] }));
  return <Animated.View style={[anim, style]}>{children}</Animated.View>;
}

/* --------------------------------------------------------------- live dot -- */

export function PulseDot({ color, size = 8 }: { color?: string; size?: number }) {
  const { palette } = useTheme();
  const c = color ?? palette.ok;
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  useEffect(() => {
    scale.value = withRepeat(withSequence(withTiming(1.7, { duration: 900 }), withTiming(1, { duration: 900 })), -1);
    opacity.value = withRepeat(withSequence(withTiming(0.4, { duration: 900 }), withTiming(1, { duration: 900 })), -1);
  }, [opacity, scale]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: opacity.value }));
  return (
    <View style={{ width: size * 2, height: size * 2, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={[anim, { width: size, height: size, borderRadius: size / 2, backgroundColor: c }]} />
    </View>
  );
}

/** Skeleton loader — shimmering placeholder that matches the design system. */
export function Skeleton({ width = "100%", height = 14, style }: { width?: number | string; height?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme().palette;
  const opacity = useSharedValue(0.5);
  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(withTiming(1, { duration: 700 }), withTiming(0.5, { duration: 700 })),
      -1,
    );
  }, [opacity]);
  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[anim, style, { width: width as never, height, borderRadius: 8, backgroundColor: t.surface2 }]}
    />
  );
}

/** Friendly empty state with title + hint. */
export function EmptyState({ title, hint, style }: { title: string; hint?: string; style?: StyleProp<ViewStyle> }) {
  const t = useTheme().palette;
  return (
    <Panel style={[{ alignItems: "center", paddingVertical: spacing.xxl, marginHorizontal: spacing.l }, style]}>
      <View style={[styles.emptyIcon, { backgroundColor: t.surface2, borderColor: t.border }]}>
        <Text style={{ color: t.faint, fontSize: 18, fontWeight: "700" }}>ø</Text>
      </View>
      <Text style={{ color: t.text, fontSize: 14, fontWeight: "700" }}>{title}</Text>
      {hint ? (
        <Text style={{ color: t.muted, fontSize: 12, marginTop: 4, textAlign: "center", lineHeight: 18 }}>{hint}</Text>
      ) : null}
    </Panel>
  );
}

/* -------------------------------------------------------- animated number -- */

export function AnimatedNumber({
  value,
  duration = 900,
  style,
}: {
  value: number;
  duration?: number;
  style?: StyleProp<TextStyle>;
}) {
  const [display, setDisplay] = useState(0);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(1, { duration, easing: Easing.out(Easing.cubic) });
  }, [duration, progress, value]);
  useAnimatedReaction(
    () => Math.round(progress.value * value),
    (current, previous) => {
      if (current !== previous) runOnJS(setDisplay)(current);
    },
    [value],
  );
  const fmt = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(1)}k` : String(n));
  return <Text style={[styles.statValue, style]}>{fmt(display)}</Text>;
}

/* ----------------------------------------------------------- press scale -- */

export const PressableScale = forwardRef<
  View,
  PressableProps & { children: ReactNode; scale?: number; style?: StyleProp<ViewStyle> }
>(function PressableScale({ children, scale = 0.97, style, ...props }, ref) {
  const v = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return (
    <Pressable
      ref={ref as never}
      onPressIn={() => (v.value = withSpring(scale, { damping: 18 }))}
      onPressOut={() => (v.value = withSpring(1, { damping: 14 }))}
      style={undefined}
      {...props}
    >
      <Animated.View style={[anim, style]}>{children}</Animated.View>
    </Pressable>
  );
});

/* ----------------------------------------------------------------- panel -- */

export function Panel({ children, style, strong = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean }) {
  const { palette: t } = useTheme();
  return (
    <View
      style={[
        styles.panel,
        strong && { backgroundColor: t.surface2, borderColor: t.border },
        {
          backgroundColor: t.surface,
          borderColor: t.border,
          shadowColor: t.shadow,
          shadowOpacity: t.shadowOpacity,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 3 },
          elevation: t.mode === "atlas" ? 2 : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Label({ children, color, style }: { children: ReactNode; color?: string; style?: StyleProp<TextStyle> }) {
  const { palette } = useTheme();
  return <Text style={[styles.label, { color: color ?? palette.muted }, style]}>{children}</Text>;
}

/* ----------------------------------------------------------------- avatar -- */

const RING_COLORS = [
  ["#6D4AFF", "#2DD4BF"],
  ["#2DD4BF", "#5FA8FF"],
  ["#F59E0B", "#6D4AFF"],
  ["#5FA8FF", "#6D4AFF"],
] as const;

/** Instagram-style avatar: initials inside a gradient story ring. */
export function Avatar({ name, size = 44, ring = true }: { name: string; size?: number; ring?: boolean }) {
  const { palette: t } = useTheme();
  const idx = name.length % RING_COLORS.length;
  const inner = size - (ring ? 6 : 0);
  const initials =
    name
      .split(/\s+/)
      .map((w) => w[0] ?? "")
      .slice(0, 2)
      .join("")
      .toUpperCase() || "R";
  const core = (
    <View
      style={{
        width: inner,
        height: inner,
        borderRadius: inner / 2,
        backgroundColor: t.surface2,
        borderWidth: ring ? 2 : 0,
        borderColor: t.bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: t.text, fontSize: inner * 0.32, fontWeight: "700" }}>{initials}</Text>
    </View>
  );
  if (!ring) return core;
  return (
    <LinearGradient
      colors={RING_COLORS[idx] as unknown as readonly [string, string, ...string[]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2, padding: 2, alignItems: "center", justifyContent: "center" }}
    >
      {core}
    </LinearGradient>
  );
}

/* ------------------------------------------------------------ round icon btn -- */

export function IconBtn({ children, onPress, hitSlop = 6 }: { children: ReactNode; onPress?: () => void; hitSlop?: number }) {
  return (
    <Pressable onPress={onPress} hitSlop={hitSlop} style={({ pressed }) => [{ opacity: pressed ? 0.55 : 1 }]}>
      {children}
    </Pressable>
  );
}

export function Divider() {
  const { palette } = useTheme();
  return <View style={[styles.divider, { backgroundColor: palette.border }]} />;
}

/* ------------------------------------------------------------ status chip -- */

export function StatusChip({ status }: { status: string }) {
  const { palette } = useTheme();
  const color = chipColor(status, palette);
  return (
    <View style={[styles.chip, { borderColor: `${color}55`, backgroundColor: `${color}18` }]}>
      <Text style={[styles.chipText, { color }]}>{status}</Text>
    </View>
  );
}

function chipColor(status: string, t: Palette): string {
  switch (status) {
    case "uploaded":
      return t.ok;
    case "uploading":
      return t.accent3;
    case "failed":
      return t.err;
    case "skipped":
      return t.warn;
    default:
      return t.muted;
  }
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "ok" | "warn" | "err" | "accent" }) {
  const { palette: t } = useTheme();
  const colors: Record<string, string> = { neutral: t.muted, ok: t.ok, warn: t.warn, err: t.err, accent: t.accent };
  const c = colors[tone];
  return (
    <View style={[styles.chip, { borderColor: `${c}55`, backgroundColor: `${c}18` }]}>
      <Text style={[styles.chipText, { color: c }]}>{children}</Text>
    </View>
  );
}

export function IconWrap({ children }: { children: ReactNode }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.iconWrap, { backgroundColor: palette.surface2, borderColor: palette.border }]}>{children}</View>
  );
}

export type IconProps = LucideProps;

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  logoWrap: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  label: {
    fontSize: 10,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    fontWeight: "600",
  },
  statValue: {
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -1,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  chipText: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: spacing.l,
  },
});
