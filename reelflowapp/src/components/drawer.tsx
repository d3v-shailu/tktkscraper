/** Left navigation drawer (custom, no extra native dependencies).
 *
 *  Slides in over a scrim from the left, groups destinations the way the
 *  product is organised (Workspace / Automation / Account) and shows the
 *  signed-in identity. Animation is transform + opacity only and honours the
 *  reduced-motion setting. */

import { useRouter } from "expo-router";
import {
  Bot,
  ChevronRight,
  CircleHelp,
  Grid2x2,
  Info,
  LayoutDashboard,
  ListChecks,
  Plug,
  ScrollText,
  Settings,
  Store,
  User,
  X,
  CalendarDays,
  Film,
} from "lucide-react-native";
import { type ReactNode, useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Logo } from "@/components/ui";
import { spacing, useTheme, TAGLINE, type Palette } from "@/lib/theme";

type Link = { label: string; icon: (c: string) => ReactNode; href: string };

const GROUPS: { title: string; links: Link[] }[] = [
  {
    title: "Workspace",
    links: [
      { label: "Overview", icon: (c) => <LayoutDashboard size={16} color={c} />, href: "/(tabs)" },
      { label: "Content library", icon: (c) => <Film size={16} color={c} />, href: "/(tabs)/queue" },
      { label: "Calendar", icon: (c) => <CalendarDays size={16} color={c} />, href: "/(tabs)/calendar" },
      { label: "Brands", icon: (c) => <Store size={16} color={c} />, href: "/(tabs)/brands" },
    ],
  },
  {
    title: "Automation",
    links: [
      { label: "Automation control", icon: (c) => <ListChecks size={16} color={c} />, href: "/settings" },
      { label: "AI studio", icon: (c) => <Bot size={16} color={c} />, href: "/settings" },
      { label: "Connections", icon: (c) => <Plug size={16} color={c} />, href: "/connections" },
      { label: "Activity log", icon: (c) => <ScrollText size={16} color={c} />, href: "/activity" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "My profile", icon: (c) => <User size={16} color={c} />, href: "/account" },
      { label: "Settings", icon: (c) => <Settings size={16} color={c} />, href: "/settings" },
      { label: "More", icon: (c) => <Grid2x2 size={16} color={c} />, href: "/(tabs)/more" },
      { label: "Help & about", icon: (c) => <CircleHelp size={16} color={c} />, href: "/about" },
    ],
  },
];

export function AppDrawer({
  open,
  onClose,
  email,
  workspace,
}: {
  open: boolean;
  onClose: () => void;
  email: string | null;
  workspace: string;
}) {
  const t = useTheme().palette;
  const s = useStyles(t);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(open);
  const progress = useSharedValue(0);
  const panelWidth = Math.min(304, width * 0.84);

  useEffect(() => {
    if (open) setMounted(true);
    progress.value = withTiming(open ? 1 : 0, {
      duration: reduced ? 0 : open ? 240 : 170,
      easing: Easing.out(Easing.cubic),
    });
    if (!open) {
      const timer = setTimeout(() => setMounted(false), reduced ? 0 : 210);
      return () => clearTimeout(timer);
    }
  }, [open, progress, reduced]);

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.value - 1) * panelWidth }],
  }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value * 0.45 }));

  if (!mounted) return null;

  const go = (href: string) => {
    onClose();
    router.push(href as never);
  };

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, scrimStyle]}>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Close navigation"
            style={[StyleSheet.absoluteFill, { backgroundColor: "#08132D" }]}
          />
        </Animated.View>

        <Animated.View
          style={[
            s.panel,
            { width: panelWidth, paddingTop: insets.top + spacing.m, paddingBottom: insets.bottom + spacing.m },
            panelStyle,
          ]}
        >
          <View style={s.head}>
            <Logo size={38} />
            <View style={{ flex: 1 }}>
              <Text style={s.brand}>VELTRIX</Text>
              <Text style={s.tagline}>{TAGLINE}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close" style={s.close}>
              <X size={16} color={t.muted} />
            </Pressable>
          </View>

          <View style={s.identity}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{(email ?? "?").slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.email} numberOfLines={1}>
                {email ?? "Not signed in"}
              </Text>
              <Text style={s.workspace} numberOfLines={1}>
                {workspace}
              </Text>
            </View>
            <ChevronRight size={15} color={t.faint} />
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.l }}>
            {GROUPS.map((group) => (
              <View key={group.title} style={s.group}>
                <Text style={s.groupTitle}>{group.title}</Text>
                {group.links.map((link) => (
                  <Pressable
                    key={`${group.title}-${link.label}`}
                    onPress={() => go(link.href)}
                    accessibilityRole="button"
                    accessibilityLabel={link.label}
                    style={({ pressed }) => [s.link, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    {link.icon(t.muted)}
                    <Text style={s.linkLabel}>{link.label}</Text>
                  </Pressable>
                ))}
              </View>
            ))}

            <View style={s.footRow}>
              <Info size={13} color={t.faint} />
              <Text style={s.foot}>Bring your own keys · v{appVersion()}</Text>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function appVersion(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Constants = require("expo-constants").default;
    return Constants?.expoConfig?.version ?? "1.0.0";
  } catch {
    return "1.0.0";
  }
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});

const useStyles = (t: Palette) =>
  StyleSheet.create({
    panel: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      backgroundColor: t.surface,
      borderRightWidth: 1,
      borderRightColor: t.border,
      paddingHorizontal: spacing.m,
    },
    head: { flexDirection: "row", alignItems: "center", gap: spacing.s, marginBottom: spacing.m },
    brand: { color: t.text, fontSize: 15, fontWeight: "700", letterSpacing: 1.2 },
    tagline: { color: t.faint, fontSize: 10.5, marginTop: 1 },
    close: {
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    identity: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.s,
      padding: spacing.s,
      borderRadius: 12,
      backgroundColor: t.surface2,
      borderWidth: 1,
      borderColor: t.border,
      marginBottom: spacing.m,
    },
    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: `${t.accent}1A`,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { color: t.accent, fontSize: 13, fontWeight: "700" },
    email: { color: t.text, fontSize: 12.5, fontWeight: "600" },
    workspace: { color: t.muted, fontSize: 10.5, marginTop: 1 },
    group: { marginBottom: spacing.m },
    groupTitle: {
      color: t.faint,
      fontSize: 10,
      fontWeight: "700",
      letterSpacing: 1.1,
      textTransform: "uppercase",
      marginBottom: 4,
      marginLeft: 6,
    },
    link: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 6,
      borderRadius: 9,
      minHeight: 42,
    },
    linkLabel: { color: t.text, fontSize: 13, fontWeight: "500" },
    footRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.s, marginLeft: 6 },
    foot: { color: t.faint, fontSize: 10.5 },
  });
