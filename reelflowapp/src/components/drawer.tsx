/** Left navigation drawer.
 *
 *  Flat rows grouped into PRODUCT / CONTENT / AUTOMATION / INSIGHTS / ACCOUNT —
 *  no cards inside the drawer. The panel slides with transform + opacity only
 *  and honours the reduced-motion setting. "Product Home" returns to the
 *  permanent VELTRIX landing page. */

import { useRouter } from "expo-router";
import {
  BarChart3,
  Bell,
  Bot,
  CalendarDays,
  ChevronRight,
  CircleHelp,
  Film,
  Info,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Plug,
  ScrollText,
  Settings,
  Store,
  User,
  X,
  Home as HomeIcon,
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
import { signOut } from "@/lib/api";
import { font, spacing, useTheme, type Palette } from "@/lib/theme";

type Link = { label: string; icon: (c: string) => ReactNode; href: string; danger?: boolean };

const GROUPS: { title: string; links: Link[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Product Home", icon: (c) => <HomeIcon size={19} color={c} />, href: "/welcome" },
      { label: "Dashboard", icon: (c) => <LayoutDashboard size={19} color={c} />, href: "/(tabs)" },
    ],
  },
  {
    title: "Content",
    links: [
      { label: "Content Library", icon: (c) => <Film size={19} color={c} />, href: "/(tabs)/queue" },
      { label: "Calendar", icon: (c) => <CalendarDays size={19} color={c} />, href: "/(tabs)/calendar" },
      { label: "Brands", icon: (c) => <Store size={19} color={c} />, href: "/(tabs)/brands" },
    ],
  },
  {
    title: "Automation",
    links: [
      { label: "Automation Control", icon: (c) => <ListChecks size={19} color={c} />, href: "/settings" },
      { label: "AI Studio", icon: (c) => <Bot size={19} color={c} />, href: "/settings" },
      { label: "Platform Connections", icon: (c) => <Plug size={19} color={c} />, href: "/connections" },
      { label: "Activity Logs", icon: (c) => <ScrollText size={19} color={c} />, href: "/activity" },
    ],
  },
  {
    title: "Insights",
    links: [
      { label: "Notifications", icon: (c) => <Bell size={19} color={c} />, href: "/activity" },
      { label: "Analytics", icon: (c) => <BarChart3 size={19} color={c} />, href: "/(tabs)/calendar" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "My Profile", icon: (c) => <User size={19} color={c} />, href: "/account" },
      { label: "Settings", icon: (c) => <Settings size={19} color={c} />, href: "/settings" },
      { label: "Help & Support", icon: (c) => <CircleHelp size={19} color={c} />, href: "/about" },
      { label: "About VELTRIX", icon: (c) => <Info size={19} color={c} />, href: "/about" },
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
  const [confirmOut, setConfirmOut] = useState(false);
  const progress = useSharedValue(0);
  const panelWidth = Math.min(300, width * 0.84);

  useEffect(() => {
    if (open) setMounted(true);
    progress.value = withTiming(open ? 1 : 0, {
      duration: reduced ? 0 : open ? 230 : 170,
      easing: Easing.out(Easing.cubic),
    });
    if (!open) {
      const timer = setTimeout(() => setMounted(false), reduced ? 0 : 200);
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

  const displayName = email ? (email.split("@")[0] ?? "User") : "Not signed in";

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
            { width: panelWidth, paddingTop: insets.top + spacing.m, paddingBottom: insets.bottom + spacing.s },
            panelStyle,
          ]}
        >
          <View style={s.head}>
            <ImageLogo />
            <View style={{ flex: 1 }}>
              <Text style={s.brand}>VELTRIX</Text>
              <Text style={s.tagline}>Automate. Publish. Amplify.</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close" style={s.close}>
              <X size={15} color={t.muted} />
            </Pressable>
          </View>

          <View style={s.identity}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{(email ?? "?").slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.email} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={s.workspace} numberOfLines={1}>
                {email ?? workspace}
              </Text>
            </View>
            <ChevronRight size={14} color={t.faint} />
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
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

            <Pressable
              onPress={() => {
                setConfirmOut(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Sign out"
              style={s.link}
            >
              <LogOut size={19} color={t.err} />
              <Text style={[s.linkLabel, { color: t.err }]}>Sign Out</Text>
            </Pressable>

            <Text style={s.foot}>Bring your own keys · v{appVersion()}</Text>
          </ScrollView>
        </Animated.View>

        <SignOutConfirm
          open={confirmOut}
          onCancel={() => setConfirmOut(false)}
          onConfirm={async () => {
            setConfirmOut(false);
            onClose();
            await signOut();
            router.replace("/login");
          }}
        />
      </View>
    </Modal>
  );
}

function SignOutConfirm({
  open,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useTheme().palette;
  if (!open) return null;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onCancel}>
      <View style={styles.centerWrap}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "#08132D99" }]} onPress={onCancel} />
        <View style={[styles.dialog, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.dialogTitle, { color: t.text }]}>Sign out?</Text>
          <Text style={[styles.dialogBody, { color: t.muted }]}>
            Your queue keeps publishing on the worker. You can sign back in any time.
          </Text>
          <View style={styles.dialogActions}>
            <Pressable onPress={onCancel} style={[styles.dialogBtn, { backgroundColor: t.surface2, borderColor: t.border }]}>
              <Text style={{ color: t.text, fontWeight: "500", fontFamily: font.medium, fontSize: 13 }}>Cancel</Text>
            </Pressable>
            <Pressable onPress={onConfirm} style={[styles.dialogBtn, { backgroundColor: t.err, borderColor: t.err }]}>
              <Text style={{ color: "#FFFFFF", fontWeight: "600", fontFamily: font.semiBold, fontSize: 13 }}>Sign out</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ImageLogo() {
  return (
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    <Image
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      source={require("../../assets/images/veltrix-logo.png")}
      style={{ width: 36, height: 36, borderRadius: 8 }}
      resizeMode="cover"
    />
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

import { Image } from "react-native";

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centerWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  dialog: { width: "100%", maxWidth: 360, borderRadius: 14, borderWidth: 1, padding: 16, gap: 10 },
  dialogTitle: { fontSize: 16, fontWeight: "600", fontFamily: font.semiBold },
  dialogBody: { fontSize: 13, lineHeight: 19 , fontFamily: font.regular },
  dialogActions: { flexDirection: "row", gap: 8, marginTop: 4 },
  dialogBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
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
    brand: { color: t.text, fontSize: 15, fontWeight: "700", fontFamily: font.bold, letterSpacing: 1.2 },
    tagline: { color: t.faint, fontSize: 10.5, marginTop: 1 , fontFamily: font.regular },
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
      marginBottom: spacing.m,
    },
    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: `${t.accent}14`,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { color: t.accent, fontSize: 13, fontWeight: "600", fontFamily: font.semiBold },
    email: { color: t.text, fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
    workspace: { color: t.muted, fontSize: 10.5, marginTop: 1 , fontFamily: font.regular },
    group: { marginBottom: spacing.s },
    groupTitle: {
      color: t.faint,
      fontSize: 10,
      fontWeight: "600", fontFamily: font.semiBold,
      letterSpacing: 1,
      textTransform: "uppercase",
      marginBottom: 2,
      marginLeft: 6,
    },
    link: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      paddingVertical: 9,
      paddingHorizontal: 6,
      borderRadius: 9,
      minHeight: 42,
    },
    linkLabel: { color: t.text, fontSize: 13, fontWeight: "500", fontFamily: font.medium },
    foot: { color: t.faint, fontSize: 10.5, marginTop: spacing.m, marginLeft: 6 , fontFamily: font.regular },
  });
