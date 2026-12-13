import Constants from "expo-constants";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  Bot,
  ChevronRight,
  CircleHelp,
  Cpu,
  Info,
  Link2,
  ListChecks,
  LogOut,
  Moon,
  Plug,
  ScrollText,
  ShieldCheck,
  Sun,
  User,
} from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassCard, SectionHead } from "@/components/glass";
import { ConfirmDialog } from "@/components/sheet";
import { Badge } from "@/components/ui";
import { signOut } from "@/lib/api";
import { webRoutes } from "@/lib/config";
import { isLiveMode } from "@/lib/supabase";
import { font, radius, spacing, useTheme, type Palette } from "@/lib/theme";

interface Row {
  key: string;
  label: string;
  hint?: string;
  icon: (color: string) => React.ReactNode;
  go: () => void;
}

export default function MoreScreen() {
  const { palette: t, mode, setMode } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const [confirmOut, setConfirmOut] = useState(false);

  const row = (props: Row) => (
    <Pressable
      key={props.key}
      onPress={props.go}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      style={({ pressed }) => [s.row, { opacity: pressed ? 0.75 : 1 }]}
    >
      <View style={[s.rowIcon, { backgroundColor: t.surface2, borderColor: t.border }]}>
        {props.icon(t.text)}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowLabel}>{props.label}</Text>
        {props.hint ? <Text style={s.rowHint}>{props.hint}</Text> : null}
      </View>
      <ChevronRight size={16} color={t.faint} />
    </Pressable>
  );

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <Text style={s.title}>More</Text>
          <Text style={s.subtitle}>
            Automation, integrations and account controls
          </Text>
        </View>

        <SectionHead title="Automation" />
        <GlassCard padding={6}>
          {row({
            key: "automation",
            label: "Automation control",
            hint: "Run now, scrape interval, worker health",
            icon: (c) => <ListChecks size={16} color={c} />,
            go: () => router.push("/settings"),
          })}
          {row({
            key: "ai",
            label: "AI studio",
            hint: "Provider, primary and fallback models",
            icon: (c) => <Bot size={16} color={c} />,
            go: () => router.push("/settings"),
          })}
          {row({
            key: "connections",
            label: "Platform connections",
            hint: "YouTube, Meta, TikTok, Apify, AI keys",
            icon: (c) => <Plug size={16} color={c} />,
            go: () => router.push("/connections"),
          })}
          {row({
            key: "activity",
            label: "Activity log",
            hint: "Scraper, uploader and AI events",
            icon: (c) => <ScrollText size={16} color={c} />,
            go: () => router.push("/activity"),
          })}
        </GlassCard>

        <SectionHead title="Appearance" />
        <GlassCard padding={14}>
          <View style={s.themeRow}>
            <Sun size={16} color={t.muted} />
            <Text style={s.rowLabel}>Theme</Text>
            <View style={{ flex: 1 }} />
            <View style={[s.segment, { backgroundColor: t.surface2, borderColor: t.border }]}>
              {([
                { id: "atlas" as const, label: "Light", icon: <Sun size={12} color={mode === "atlas" ? "#FFFFFF" : t.muted} /> },
                { id: "eclipse" as const, label: "Dark", icon: <Moon size={12} color={mode === "eclipse" ? "#FFFFFF" : t.muted} /> },
              ]).map((o) => {
                const active = mode === o.id;
                return (
                  <Pressable
                    key={o.id}
                    onPress={() => setMode(o.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[s.segmentItem, active && { backgroundColor: t.accent }]}
                  >
                    {o.icon}
                    <Text style={[s.segmentText, { color: active ? "#FFFFFF" : t.muted }]}>
                      {o.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </GlassCard>

        <SectionHead title="Account" />
        <GlassCard padding={6}>
          {row({
            key: "profile",
            label: "My profile",
            hint: "Email, password reset, security",
            icon: (c) => <User size={16} color={c} />,
            go: () => router.push("/account"),
          })}
          {row({
            key: "keys",
            label: "Credentials & keys",
            hint: "Manage on the VELTRIX dashboard",
            icon: (c) => <Link2 size={16} color={c} />,
            go: () => WebBrowser.openBrowserAsync(webRoutes.connections).catch(() => {}),
          })}
          {row({
            key: "security",
            label: "Security model",
            hint: "Row-level security, your own project",
            icon: (c) => <ShieldCheck size={16} color={c} />,
            go: () => WebBrowser.openBrowserAsync(webRoutes.settings).catch(() => {}),
          })}
        </GlassCard>

        <SectionHead title="Support" />
        <GlassCard padding={6}>
          {row({
            key: "help",
            label: "Help & documentation",
            hint: "Setup guides on the dashboard",
            icon: (c) => <CircleHelp size={16} color={c} />,
            go: () => WebBrowser.openBrowserAsync(`${webRoutes.settings.replace(/\/settings$/, "")}/docs`).catch(() => {}),
          })}
          {row({
            key: "about",
            label: "About VELTRIX",
            hint: `Version ${Constants.expoConfig?.version ?? "1.0.0"}`,
            icon: (c) => <Info size={16} color={c} />,
            go: () => router.push("/about"),
          })}
        </GlassCard>

        <GlassCard padding={14} style={{ marginTop: spacing.s }}>
          <View style={s.statusRow}>
            <Cpu size={15} color={t.muted} />
            <Text style={s.statusText}>
              {isLiveMode ? "Connected to your Supabase project" : "Demo mode — sample data"}
            </Text>
            <Badge tone={isLiveMode ? "ok" : "warn"}>{isLiveMode ? "Live" : "Demo"}</Badge>
          </View>
        </GlassCard>

        <Pressable
          onPress={() => setConfirmOut(true)}
          style={s.signOut}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <LogOut size={15} color={t.err} />
          <Text style={s.signOutText}>Sign out</Text>
        </Pressable>

        <View style={{ height: 108 }} />
      </ScrollView>

      <ConfirmDialog
        open={confirmOut}
        title="Sign out?"
        message="Your queue keeps publishing on the worker. You can sign back in any time."
        confirmLabel="Sign out"
        onConfirm={async () => {
          setConfirmOut(false);
          await signOut();
          router.replace("/login");
        }}
        onCancel={() => setConfirmOut(false)}
      />
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    content: { paddingHorizontal: spacing.l, paddingBottom: spacing.xl, gap: spacing.s },
    header: { paddingTop: spacing.s, paddingBottom: spacing.s },
    title: { color: t.text, fontSize: 24, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.4 },
    subtitle: { color: t.muted, fontSize: 12.5, marginTop: 2 , fontFamily: font.regular },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.m,
      paddingVertical: 11,
      paddingHorizontal: 8,
    },
    rowIcon: {
      width: 32,
      height: 32,
      borderRadius: 9,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    rowLabel: { color: t.text, fontSize: 13.5, fontWeight: "600", fontFamily: font.semiBold },
    rowHint: { color: t.muted, fontSize: 11, marginTop: 2 , fontFamily: font.regular },
    themeRow: { flexDirection: "row", alignItems: "center", gap: spacing.s },
    segment: { flexDirection: "row", borderRadius: radius.s, borderWidth: 1, padding: 2 },
    segmentItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      height: 30,
      borderRadius: radius.s - 4,
    },
    segmentText: { fontSize: 11.5, fontWeight: "600", fontFamily: font.semiBold },
    statusRow: { flexDirection: "row", alignItems: "center", gap: spacing.s },
    statusText: { color: t.muted, fontSize: 12, flex: 1 , fontFamily: font.regular },
    signOut: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 46,
      borderRadius: radius.s,
      borderWidth: 1,
      borderColor: `${t.err}40`,
      backgroundColor: `${t.err}0D`,
      marginTop: spacing.s,
    },
    signOutText: { color: t.err, fontSize: 13, fontWeight: "600", fontFamily: font.semiBold },
  });
