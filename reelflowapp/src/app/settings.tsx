import Constants from "expo-constants";
import { useFocusEffect, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  ChevronRight,
  Cpu,
  ExternalLink,
  Link2,
  LogOut,
  Moon,
  Play,
  ShieldCheck,
  Sun,
  User,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { GlassCard, SectionHead } from "@/components/glass";
import { DetailHero } from "@/components/hero";
import {
  Field,
  InlineError,
  InlineNotice,
  PrimaryButton,
  Segmented,
  TextField,
} from "@/components/forms";
import { Divider, Label } from "@/components/ui";
import {
  DEFAULT_SETTINGS,
  getSettings,
  requestRun,
  saveSettings,
  type UserSettings,
} from "@/lib/account";
import { getSessionEmail, getWorkerStatus, signOut, type WorkerStatus } from "@/lib/api";
import { webRoutes } from "@/lib/config";
import { isLiveMode } from "@/lib/supabase";
import { font, radius, spacing, useTheme, type Palette } from "@/lib/theme";

function ThemeToggle() {
  const { palette: t, mode, setMode } = useTheme();
  const s = useStyles(t);
  const options: { id: "atlas" | "eclipse"; label: string; icon: React.ReactNode }[] = [
    { id: "atlas", label: "Light", icon: <Sun size={15} color={mode === "atlas" ? t.text : t.muted} /> },
    { id: "eclipse", label: "Dark", icon: <Moon size={15} color={mode === "eclipse" ? t.text : t.muted} /> },
  ];
  return (
    <View style={[s.toggleWrap, { backgroundColor: t.surface2, borderColor: t.border }]}>
      {options.map((o) => {
        const active = mode === o.id;
        return (
          <Pressable
            key={o.id}
            onPress={() => setMode(o.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={s.toggleOption}
          >
            {active ? <Animated.View entering={FadeIn.duration(180)} style={[s.togglePill, { backgroundColor: t.surface, borderColor: t.border }]} /> : null}
            <View style={s.toggleInner}>
              {o.icon}
              <Text style={[s.toggleText, { color: active ? t.text : t.muted }, active && { fontWeight: "700", fontFamily: font.bold }]}>
                {o.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function Row({
  icon,
  label,
  hint,
  onPress,
  trailing,
}: {
  icon: React.ReactNode;
  label: string;
  hint?: string;
  onPress?: () => void;
  trailing?: React.ReactNode;
}) {
  const t = useTheme().palette;
  const s = useStyles(t);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={s.row}
    >
      <View style={[s.rowIcon, { backgroundColor: t.surface2, borderColor: t.border }]}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowLabel}>{label}</Text>
        {hint ? <Text style={s.rowHint}>{hint}</Text> : null}
      </View>
      {trailing ?? (onPress ? <ChevronRight size={16} color={t.faint} /> : null)}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const { palette: t } = useTheme();
  const s = useStyles(t);
  const router = useRouter();

  const [worker, setWorker] = useState<WorkerStatus | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [draft, setDraft] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [runBusy, setRunBusy] = useState(false);

  const load = useCallback(async () => {
    const [workerStatus, sessionEmail, userSettings] = await Promise.all([
      getWorkerStatus().catch(() => null),
      getSessionEmail().catch(() => null),
      getSettings().catch(() => DEFAULT_SETTINGS),
    ]);
    setWorker(workerStatus);
    setEmail(sessionEmail);
    setSettings(userSettings);
    setDraft(userSettings);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    const timer = setInterval(() => {
      getWorkerStatus().then(setWorker).catch(() => {});
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  const workerLive = worker?.seenSeconds != null && worker.seenSeconds <= 900;
  const primaryModel = draft.ai_primary_model?.trim() ?? "";
  const modelTouchesWrongProvider = primaryModel
    ? draft.ai_provider === "nvidia"
      ? primaryModel.includes(":") || primaryModel.startsWith("nvidia/")
      : !primaryModel.includes("/")
    : false;

  const dirty = Boolean(
    settings &&
      (settings.ai_provider !== draft.ai_provider ||
        settings.ai_primary_model !== draft.ai_primary_model ||
        settings.ai_fallback_model !== draft.ai_fallback_model ||
        settings.scrape_interval_hours !== draft.scrape_interval_hours),
  );

  async function persist() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await saveSettings({
        ai_provider: draft.ai_provider,
        ai_primary_model: draft.ai_primary_model?.trim() || null,
        ai_fallback_model: draft.ai_fallback_model?.trim() || null,
        scrape_interval_hours: draft.scrape_interval_hours,
      });
      setSettings({ ...draft });
      setNotice("Automation settings saved. The worker picks them up on the next cycle.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function runNow() {
    setRunBusy(true);
    setError("");
    setNotice("");
    try {
      await requestRun();
      setNotice("Run requested. The worker starts within a minute when it is online.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunBusy(false);
    }
  }

  async function doSignOut() {
    await signOut();
    router.replace("/login");
  }

  const heartbeat = useMemo(() => {
    if (worker?.seenSeconds == null) return "no heartbeat yet";
    const mins = Math.floor(worker.seenSeconds / 60);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    return `${Math.floor(mins / 60)} h ago`;
  }, [worker?.seenSeconds]);

  return (
    <View style={s.safe}>
      <DetailHero
        title="Automation & settings"
        subtitle={email ?? (isLiveMode ? "Session expired" : "Demo workspace")}
        onBack={() => router.back()}
      />

      <View style={s.statusStrip}>
        <View style={s.statusItem}>
          <Text style={s.statusLabel}>Worker</Text>
          <Text style={[s.statusValue, { color: workerLive ? t.ok : t.warn }]}>
            {workerLive ? "Online" : "Offline"}
          </Text>
        </View>
        <View style={s.statusDivider} />
        <View style={s.statusItem}>
          <Text style={s.statusLabel}>Last seen</Text>
          <Text style={s.statusValue}>{heartbeat.replace(" ago", "")}</Text>
        </View>
        <View style={s.statusDivider} />
        <View style={s.statusItem}>
          <Text style={s.statusLabel}>Schema</Text>
          <Text style={s.statusValue}>{worker?.schemaVersion ? `v${worker.schemaVersion}` : "—"}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        <SectionHead title="Automation" />
        <GlassCard padding={14}>
          <View style={{ gap: spacing.m }}>
            <Row
              icon={<Play size={15} color={t.accent} />}
              label="Run pipeline now"
              hint="Scrape, write captions, publish — one pass."
              trailing={
                runBusy ? (
                  <ActivityIndicator color={t.accent} size="small" />
                ) : (
                  <ChevronRight size={16} color={t.faint} />
                )
              }
              onPress={runNow}
            />
            <Divider />
            <Field label="Scrape interval (hours)" hint="How often the worker looks for new videos.">
              <View style={s.stepperRow}>
                {[6, 12, 24, 48].map((hours) => {
                  const active = draft.scrape_interval_hours === hours;
                  return (
                    <Pressable
                      key={hours}
                      onPress={() => setDraft((p) => ({ ...p, scrape_interval_hours: hours }))}
                      style={[
                        s.presetChip,
                        {
                          backgroundColor: active ? `${t.accent}1A` : t.surface,
                          borderColor: active ? t.accent : t.border,
                        },
                      ]}
                    >
                      <Text style={[s.presetText, { color: active ? t.accent : t.muted }]}>{hours}h</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Field>
          </View>
        </GlassCard>

        <SectionHead title="AI writer" />
        <GlassCard padding={14}>
          <View style={{ gap: spacing.m }}>
            <Field label="Provider" hint="Both run on your own API key, set on the dashboard.">
              <Segmented<UserSettings["ai_provider"]>
                value={draft.ai_provider}
                onChange={(v) => setDraft((p) => ({ ...p, ai_provider: v }))}
                options={[
                  { id: "openrouter", label: "OpenRouter" },
                  { id: "nvidia", label: "NVIDIA" },
                ]}
              />
            </Field>
            <Field
              label="Primary model"
              hint={
                draft.ai_provider === "nvidia"
                  ? "NVIDIA NIM ids look like meta/llama-3.1-8b-instruct — no vendor prefix, no :free suffix."
                  : "OpenRouter ids look like nvidia/nemotron-3.5-lightning:free."
              }
            >
              <TextField
                value={draft.ai_primary_model ?? ""}
                onChangeText={(v) => setDraft((p) => ({ ...p, ai_primary_model: v }))}
                placeholder="nvidia/nemotron-3.5-lightning:free"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Primary AI model"
              />
            </Field>
            {modelTouchesWrongProvider ? (
              <Text style={s.warnText}>
                {draft.ai_provider === "nvidia"
                  ? "This id is an OpenRouter id. NVIDIA NIM answers HTTP 404 for it — pick a NIM model id or switch the provider."
                  : "This looks like a NVIDIA NIM id. OpenRouter needs vendor/model (optionally :free)."}
              </Text>
            ) : null}
            <Field label="Fallback model" hint="Used when the primary is rate-limited.">
              <TextField
                value={draft.ai_fallback_model ?? ""}
                onChangeText={(v) => setDraft((p) => ({ ...p, ai_fallback_model: v }))}
                placeholder="meta-llama/llama-3.1-8b-instruct:free"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Fallback AI model"
              />
            </Field>
            <PrimaryButton
              label={dirty ? "Save automation" : "Saved"}
              onPress={persist}
              busy={saving}
              disabled={!dirty || saving}
              icon={<Cpu size={15} color="#FFFFFF" />}
            />
            <InlineError message={error} />
            <InlineNotice message={notice} />
          </View>
        </GlassCard>

        <SectionHead title="Appearance" />
        <GlassCard padding={14}>
          <Label>Theme</Label>
          <View style={{ height: spacing.s }} />
          <ThemeToggle />
        </GlassCard>

        <SectionHead title="Account" />
        <GlassCard padding={6}>
          <Row
            icon={<User size={15} color={t.text} />}
            label="Profile & security"
            hint="Email, password reset, session"
            onPress={() => router.push("/account")}
          />
          <Divider />
          <Row
            icon={<Link2 size={15} color={t.text} />}
            label="Connections"
            hint="Platform accounts and API keys"
            onPress={() => router.push("/connections")}
          />
          <Divider />
          <Row
            icon={<ShieldCheck size={15} color={t.text} />}
            label="Keys live in your Supabase"
            hint="Bring-your-own-credentials, no shared pools"
            onPress={() => WebBrowser.openBrowserAsync(webRoutes.settings).catch(() => {})}
            trailing={<ExternalLink size={15} color={t.faint} />}
          />
        </GlassCard>

        <Pressable onPress={doSignOut} style={s.signOut} accessibilityRole="button">
          <LogOut size={15} color={t.err} />
          <Text style={s.signOutText}>Sign out</Text>
        </Pressable>

        <Text style={s.version}>
          VELTRIX {Constants.expoConfig?.version ?? "1.0.0"} · {isLiveMode ? "live" : "demo"} mode
        </Text>
        <View style={{ height: 110 }} />
      </ScrollView>
    </View>
  );
}

const useStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    content: { paddingHorizontal: spacing.l, paddingBottom: spacing.xl, gap: spacing.s, paddingTop: spacing.m },
    statusStrip: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: spacing.l,
      paddingVertical: spacing.m,
      backgroundColor: t.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.border,
    },
    statusItem: { flex: 1, alignItems: "center", gap: 2 },
    statusLabel: { color: t.muted, fontSize: 10.5 , fontFamily: font.regular },
    statusValue: { color: t.text, fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
    statusDivider: { width: 1, height: 22, backgroundColor: t.border },
    row: { flexDirection: "row", alignItems: "center", gap: spacing.m, paddingVertical: 10, paddingHorizontal: 8 },
    rowIcon: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    rowLabel: { color: t.text, fontSize: 14, fontWeight: "600", fontFamily: font.semiBold },
    rowHint: { color: t.muted, fontSize: 11.5, marginTop: 2 , fontFamily: font.regular },
    toggleWrap: { flexDirection: "row", padding: 4, borderRadius: radius.s, borderWidth: 1, gap: 4 },
    toggleOption: { flex: 1, alignItems: "center", justifyContent: "center", height: 40 },
    togglePill: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: radius.s - 4,
      borderWidth: 1,
    },
    toggleInner: { flexDirection: "row", alignItems: "center", gap: 6 },
    toggleText: { fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
    stepperRow: { flexDirection: "row", gap: spacing.s },
    presetChip: {
      flex: 1,
      height: 42,
      borderRadius: radius.s,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    presetText: { fontSize: 13, fontWeight: "700", fontFamily: font.bold },
    signOut: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 48,
      borderRadius: radius.s,
      borderWidth: 1,
      borderColor: `${t.err}40`,
      backgroundColor: `${t.err}0D`,
      marginTop: spacing.m,
    },
    signOutText: { color: t.err, fontSize: 13.5, fontWeight: "700", fontFamily: font.bold },
    warnText: { color: t.warn, fontSize: 11.5, lineHeight: 17 , fontFamily: font.regular },
    version: { color: t.faint, fontSize: 11, textAlign: "center", marginTop: spacing.m , fontFamily: font.regular },
  });
