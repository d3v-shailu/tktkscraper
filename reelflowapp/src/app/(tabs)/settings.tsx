import { useRouter } from "expo-router";
import { BookOpen, ChevronRight, Cloud, Database, LogOut, Moon, Smartphone, Sun } from "lucide-react-native";
import { useEffect, useState, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, Badge, Divider, IconBtn, Label, Panel, Reveal } from "@/components/ui";
import { getSessionEmail, getWorkerStatus, signOut, type WorkerStatus } from "@/lib/api";
import { isLiveMode } from "@/lib/supabase";
import { useTheme, spacing, TAGLINE, type Palette } from "@/lib/theme";

/** Solar / Lunar segmented control with a sliding pill. */
function ThemeToggle() {
  const { palette: t, mode, setMode } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const options: { id: "atlas" | "eclipse"; label: string; icon: React.ReactNode }[] = [
    { id: "atlas", label: "Light", icon: <Sun size={15} color={mode === "atlas" ? t.text : t.muted} /> },
    { id: "eclipse", label: "Dark", icon: <Moon size={15} color={mode === "eclipse" ? t.text : t.muted} /> },
  ];
  return (
    <View style={s.toggleWrap}>
      {options.map((o) => {
        const active = mode === o.id;
        return (
          <Pressable key={o.id} onPress={() => setMode(o.id)} style={s.toggleOption}>
            {active ? (
              <Animated.View entering={FadeIn.duration(180)} style={s.togglePill} />
            ) : null}
            <View style={s.toggleInner}>
              {o.icon}
              <Text style={[s.toggleText, active && s.toggleTextActive]}>{o.label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const KEY_GUIDES: { title: string; steps: string[] }[] = [
  {
    title: "Apify token (scraping)",
    steps: ["apify.com → sign in", "Settings → API & Integrations", "Copy the personal token (apify_api_…)"],
  },
  {
    title: "AI provider (descriptions)",
    steps: ["OpenRouter: openrouter.ai/keys → sk-or-v1-…", "or NVIDIA: build.nvidia.com → nvapi-…"],
  },
  {
    title: "YouTube",
    steps: ["console.cloud.google.com → new project", "Enable YouTube Data API v3", "OAuth consent + web client", "Connect with Google on the dashboard"],
  },
  {
    title: "Facebook & Instagram",
    steps: ["developers.facebook.com → Business app", "Add Facebook Login + redirect URI", "Connect with Meta on the dashboard", "IG: Business/Creator, linked to a page"],
  },
];

export default function SettingsScreen() {
  const { palette: t } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const [worker, setWorker] = useState<WorkerStatus | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    getWorkerStatus().then(setWorker).catch(() => setWorker(null));
    getSessionEmail().then(setEmail).catch(() => setEmail(null));
  }, []);

  async function doSignOut() {
    await signOut();
    router.replace("/login");
  }

  const workerLive = worker?.seenSeconds != null && worker.seenSeconds <= 900;

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={s.content}>
        {/* ----------------------------------------------- profile row (IG) -- */}
        <Reveal style={s.profileRow}>
          <Avatar name={email ?? "Reel Flow"} size={64} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={s.email}>{email ?? "demo user"}</Text>
            <Text style={s.tagline}>{TAGLINE}</Text>
          </View>
          <Badge tone={isLiveMode ? "ok" : "warn"}>{isLiveMode ? "live" : "demo"}</Badge>
        </Reveal>
        <Divider />

        {/* --------------------------------------------------- status group -- */}
        <Reveal delay={60}>
          <Label>appearance</Label>
          <ThemeToggle />
        </Reveal>

        <Reveal delay={100}>
          <View style={s.row}>
            <View style={s.iconWrap}>
              {isLiveMode ? <Database size={16} color={t.ok} /> : <Smartphone size={16} color={t.warn} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{isLiveMode ? "Supabase connection" : "Demo mode"}</Text>
              <Text style={s.rowHint}>
                {isLiveMode ? "Your data, scoped by row-level security." : "Sample data — add env keys for live mode."}
              </Text>
            </View>
          </View>
          <Divider />
          <View style={s.row}>
            <View style={s.iconWrap}>
              <Cloud size={16} color={workerLive ? t.ok : t.warn} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>Worker</Text>
              <Text style={s.rowHint}>
                {worker?.seenSeconds != null
                  ? workerLive
                    ? `Heartbeat ${Math.round(worker.seenSeconds / 60)} min ago`
                    : `Last seen ${Math.round(worker.seenSeconds / 60)} min ago`
                  : "No heartbeat yet"}
                {worker?.schemaVersion ? ` · schema v${worker.schemaVersion}` : ""}
              </Text>
            </View>
            <Badge tone={workerLive ? "ok" : "warn"}>{workerLive ? "live" : "stale"}</Badge>
          </View>
          <Divider />
        </Reveal>

        {/* -------------------------------------------------- key guides -- */}
        <Reveal delay={160} style={s.section}>
          <Label>how to get your keys</Label>
          {KEY_GUIDES.map((g) => (
            <View key={g.title}>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{g.title}</Text>
                  {g.steps.map((stp) => (
                    <Text key={stp} style={s.step}>· {stp}</Text>
                  ))}
                </View>
                <ChevronRight size={14} color={t.muted} />
              </View>
              <Divider />
            </View>
          ))}
          <Text style={s.moreHint}>Full guides: web dashboard → Docs.</Text>
        </Reveal>

        {/* ------------------------------------------------------ actions -- */}
        <Reveal delay={240}>
          <View style={s.row}>
            <View style={s.iconWrap}>
              <BookOpen size={16} color={t.accent2} />
            </View>
            <Text style={s.rowTitle}>About</Text>
            <Text style={s.version}>v1.0.0 · MIT</Text>
          </View>
          <Divider />
          <IconBtn onPress={() => void doSignOut()}>
            <View style={s.row}>
              <View style={[s.iconWrap, s.dangerWrap]}>
                <LogOut size={16} color={t.err} />
              </View>
              <Text style={[s.rowTitle, { color: t.err }]}>Sign out</Text>
            </View>
          </IconBtn>
          <Divider />
        </Reveal>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: t.bg },
  content: { paddingBottom: 48 },
  profileRow: { flexDirection: "row", alignItems: "center", gap: spacing.l, padding: spacing.l },
  email: { color: t.text, fontSize: 16, fontWeight: "700" },
  tagline: { color: t.muted, fontSize: 12, marginTop: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.m, paddingHorizontal: spacing.l, paddingVertical: spacing.m },
  rowTitle: { color: t.text, fontSize: 14, fontWeight: "600", flex: 1 },
  rowHint: { color: t.muted, fontSize: 11.5, lineHeight: 16, marginTop: 1 },
  step: { color: t.muted, fontSize: 12, lineHeight: 19 },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: t.border,
    backgroundColor: t.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  dangerWrap: { borderColor: `${t.err}44`, backgroundColor: `${t.err}12` },
  section: { marginTop: spacing.l },
  moreHint: { color: t.muted, fontSize: 11, fontStyle: "italic", paddingHorizontal: spacing.l, paddingVertical: spacing.s },
  version: { color: t.muted, fontSize: 11 },
  toggleWrap: {
    flexDirection: "row",
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 12,
    padding: 3,
    marginTop: 8,
  },
  toggleOption: { flex: 1, borderRadius: 9 },
  togglePill: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: t.accent,
    borderRadius: 9,
    opacity: 0.18,
    borderWidth: 1,
    borderColor: `${t.accent}66`,
  },
  toggleInner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 10 },
  toggleText: { color: t.muted, fontSize: 13, fontWeight: "700" },
  toggleTextActive: { color: t.text },
});
