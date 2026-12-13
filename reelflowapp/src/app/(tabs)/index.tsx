import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  Bell,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CalendarDays,
  Film,
  Menu,
  Play,
  Plus,
  Radio,
  Send,
  XCircle,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppDrawer } from "@/components/drawer";
import { FlatRow, Surface } from "@/components/glass";
import { EmptyState, Reveal, Skeleton, StatusChip } from "@/components/ui";
import { listLogs, requestRun, type LogEntry } from "@/lib/account";
import {
  getBrands,
  getOverview,
  getQueue,
  getWorkerStatus,
  getSessionEmail,
  type Brand,
  type Overview,
  type QueueItem,
  type WorkerStatus,
} from "@/lib/api";
import { getPublishingHistory, type DayBucket } from "@/lib/calendar";
import { listProfiles } from "@/lib/brands";
import { eventTitle, formatTime } from "@/lib/logfmt";
import { isFailed } from "@/lib/queue";
import { font, spacing, useTheme, type Palette } from "@/lib/theme";

function MetricCell({
  value,
  label,
  tone,
  align = "left",
}: {
  value: string;
  label: string;
  tone?: string;
  align?: "left" | "right";
}) {
  const t = useTheme().palette;
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={[s.metricCell, align === "right" && { alignItems: "flex-end" }]}>
      <Text style={[s.metricValue, tone ? { color: tone } : null]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={s.metricLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function MiniBar({ day, published, max, accent }: { day: string; published: number; max: number; accent: string }) {
  const height = max > 0 ? Math.max(4, Math.round((published / max) * 64)) : 4;
  const label = new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "narrow" });
  return (
    <View style={{ alignItems: "center", gap: 4, flex: 1 }}>
      <View style={{ height: 64, justifyContent: "flex-end" }}>
        <View style={{ width: 14, height, borderRadius: 4, backgroundColor: published > 0 ? accent : "#C9CFDA" }} />
      </View>
      <Text style={{ color: "#94A3B8", fontSize: 9.5 , fontFamily: font.regular }}>{label}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 9.5, fontWeight: "600", fontFamily: font.semiBold }}>{published || ""}</Text>
    </View>
  );
}

export default function HomeScreen() {
  const { palette: t } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();

  const [overview, setOverview] = useState<Overview | null>(null);
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [worker, setWorker] = useState<WorkerStatus | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [history, setHistory] = useState<DayBucket[]>([]);
  const [range, setRange] = useState<7 | 30>(7);
  const [profiles, setProfiles] = useState<number | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [runBusy, setRunBusy] = useState(false);
  const [runNote, setRunNote] = useState("");
  const [drawer, setDrawer] = useState(false);

  const load = useCallback(async () => {
    const [o, q, b, w, l, mail, hist, prof] = await Promise.all([
      getOverview().catch(() => null),
      getQueue().catch(() => []),
      getBrands().catch(() => []),
      getWorkerStatus().catch(() => null),
      listLogs({ from: 0, to: 2 }).catch(() => []),
      getSessionEmail().catch(() => null),
      getPublishingHistory(30).catch(() => []),
      listProfiles().then((p) => p.length).catch(() => null),
    ]);
    setOverview(o);
    setQueue(q);
    setBrands(b);
    setWorker(w);
    setLogs(l);
    setEmail(mail);
    setHistory(hist);
    setProfiles(prof);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  async function runNow() {
    setRunBusy(true);
    setRunNote("");
    try {
      await requestRun();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setRunNote("Run requested — the worker starts within a minute when online.");
    } catch (err) {
      setRunNote(err instanceof Error ? err.message : String(err));
    } finally {
      setRunBusy(false);
    }
  }

  const workerLive = worker?.seenSeconds != null && worker.seenSeconds <= 900;
  const heartbeat = (() => {
    if (worker?.seenSeconds == null) return "no heartbeat yet";
    const mins = Math.floor(worker.seenSeconds / 60);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ago`;
  })();

  const displayName = email ? email.split("@")[0] : "";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  /** Only genuinely waiting content — never published, failed or skipped rows. */
  const upcoming = (queue ?? []).filter((i) => !i.fully_done && !isFailed(i)).slice(0, 4);

  const chart = useMemo(() => {
    const days = range === 7 ? 7 : 30;
    const byDay = new Map(history.map((h) => [h.day, h]));
    const out: { day: string; published: number }[] = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(Date.now() - i * 86_400_000);
      const key = new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
      out.push({ day: key, published: byDay.get(key)?.published ?? 0 });
    }
    return out;
  }, [history, range]);
  const chartMax = Math.max(1, ...chart.map((c) => c.published));
  const last7 = chart.slice(-7);

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      {/* ------------------------------------------------------- app bar -- */}
      <View style={s.appBar}>
        <Pressable
          onPress={() => setDrawer(true)}
          style={s.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Open navigation"
        >
          <Menu size={18} color={t.text} />
        </Pressable>
        <View style={s.wordmark}>
          <Image
            source={require("../../../assets/images/veltrix-mark.png")}
            style={s.wordmarkLogo}
            resizeMode="cover"
          />
          <Text style={s.wordmarkText}>VELTRIX</Text>
        </View>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => router.push("/activity")}
          style={s.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Open activity log"
        >
          <Bell size={16} color={t.text} />
        </Pressable>
        <Pressable
          onPress={() => router.push("/account")}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
        >
          <View style={s.avatar}>
            <Text style={s.avatarText}>{(email ?? "V").slice(0, 1).toUpperCase()}</Text>
          </View>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} colors={[t.accent]} />
        }
      >
        {/* -------------------------------------------- workspace selector -- */}
        <Pressable
          onPress={() => router.push("/(tabs)/brands")}
          style={s.workspaceRow}
          accessibilityRole="button"
          accessibilityLabel="Switch workspace"
        >
          <View style={s.workspaceAvatar}>
            <Text style={s.workspaceAvatarText}>
              {(brands[0]?.name ?? "All").slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <Text style={s.workspaceName} numberOfLines={1}>
            {brands.length === 1 ? brands[0].name : brands.length > 1 ? `${brands.length} brands` : "No workspace yet"}
          </Text>
          <ChevronDown size={14} color={t.faint} />
        </Pressable>

        {/* -------------------------------------------------- welcome row --- */}
        <View style={s.welcome}>
          <Text style={s.greeting}>
            {greeting}
            {displayName ? `, ${displayName}` : ""}
          </Text>
          <Text style={s.greetingSub}>Here's what's happening with your content.</Text>
          <View style={s.statusLine}>
            <View style={[s.statusDot, { backgroundColor: workerLive ? t.ok : t.warn }]} />
            <Text style={s.statusText}>
              Automation {workerLive ? "running" : "idle"} · heartbeat {heartbeat}
            </Text>
          </View>
        </View>

        {/* -------------------------------------------------- quick actions -- */}
        <View style={s.quickRow}>
          <Pressable
            onPress={runNow}
            disabled={runBusy}
            style={({ pressed }) => [s.quickPrimary, { opacity: pressed || runBusy ? 0.85 : 1 }]}
          >
            <Play size={13} color="#FFFFFF" fill="#FFFFFF" />
            <Text style={s.quickPrimaryText}>{runBusy ? "Starting…" : "Run automation"}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/(tabs)/queue")} style={s.quickChip}>
            <Film size={13} color={t.text} />
            <Text style={s.quickChipText}>Content</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/brand/new")} style={s.quickChip}>
            <Plus size={13} color={t.text} />
            <Text style={s.quickChipText}>Brand</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/(tabs)/calendar")} style={s.quickChip}>
            <CalendarDays size={13} color={t.text} />
            <Text style={s.quickChipText}>Calendar</Text>
          </Pressable>
        </View>
        {runNote ? (
          <Text style={[s.note, { color: runNote.startsWith("Run requested") ? t.ok : t.err }]}>{runNote}</Text>
        ) : null}

        {/* --------------------------------------------- metrics (2x2 grid) -- */}
        <Surface padding={4} style={{ marginTop: spacing.s }}>
          <View style={s.metricGrid}>
            <MetricCell value={overview ? String(overview.queued) : "—"} label="Queued" tone={t.accent} />
            <MetricCell
              value={overview ? String(overview.uploadedToday) : "—"}
              label="Published · 24h"
              align="right"
              tone={t.ok}
            />
          </View>
          <View style={s.metricDivider} />
          <View style={s.metricGrid}>
            <MetricCell
              value={overview ? String(overview.failed) : "—"}
              label="Failed"
              tone={overview?.failed ? t.err : undefined}
            />
            <MetricCell
              value={overview?.successRate != null ? `${Math.round(overview.successRate * 100)}%` : "N/A"}
              label="Success rate"
              align="right"
            />
          </View>
        </Surface>

        {/* ------------------------------------------- publishing activity --- */}
        <Surface tone="navy" padding={16} style={{ marginTop: spacing.s }}>
          <View style={s.chartHead}>
            <Text style={s.chartTitle}>Publishing activity</Text>
            <View style={s.rangeRow}>
              {([7, 30] as const).map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setRange(r)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: range === r }}
                  style={[s.rangeChip, range === r && { backgroundColor: "rgba(255,255,255,0.18)" }]}
                >
                  <Text style={s.rangeText}>{r}d</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={s.chartRow}>
            {(range === 7 ? last7 : chart).map((c) => (
              <MiniBar key={c.day} day={c.day} published={c.published} max={chartMax} accent={t.accent === "#D4143D" ? "#F04460" : t.accent} />
            ))}
          </View>
          <Text style={s.chartFoot}>
            Real uploads from your worker — 7-day total: {last7.reduce((n, c) => n + c.published, 0)}
          </Text>
        </Surface>

        {/* ------------------------------------------------ pipeline row ---- */}
        <Surface padding={14} style={{ marginTop: spacing.s }}>
          <View style={s.pipelineRow}>
            {[
              { label: "Collection", value: profiles != null ? String(profiles) : "—", icon: <Radio size={13} color={t.muted} /> },
              { label: "AI", value: "—", icon: <Bot size={13} color={t.muted} /> },
              { label: "Queue", value: overview ? String(overview.queued) : "—", icon: <Film size={13} color={t.muted} /> },
              { label: "Published", value: overview ? String(overview.uploadedAllTime) : "—", icon: <Send size={13} color={t.muted} /> },
            ].map((stage, i) => (
              <View key={stage.label} style={[s.pipelineStage, i > 0 && s.pipelineDivider]}>
                {stage.icon}
                <Text style={s.pipelineValue} numberOfLines={1}>
                  {stage.value}
                </Text>
                <Text style={s.pipelineLabel} numberOfLines={1}>
                  {stage.label}
                </Text>
              </View>
            ))}
          </View>
        </Surface>

        {/* ------------------------------------------------------- brands --- */}
        <Text style={s.sectionTitle}>Active brands</Text>
        <Surface padding={4}>
          {brands.length === 0 ? (
            <View style={{ padding: 14 }}>
              <Text style={s.emptyText}>No brands yet — create one to start the pipeline.</Text>
              <Pressable onPress={() => router.push("/brand/new")} style={s.emptyCta}>
                <Plus size={13} color="#FFFFFF" />
                <Text style={s.emptyCtaText}>Create brand</Text>
              </Pressable>
            </View>
          ) : (
            brands.map((b, i) => (
              <Pressable
                key={b.id}
                onPress={() => router.push(`/brand/${b.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${b.name}`}
              >
                <FlatRow style={[s.brandRow, i > 0 && s.hairline]}>
                  <View style={s.brandAvatar}>
                    <Text style={s.brandAvatarText}>{b.name.slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.brandName} numberOfLines={1}>
                      {b.name}
                    </Text>
                    <Text style={s.brandMeta} numberOfLines={1}>
                      {b.enabled_platforms.map((p) => p.slice(0, 2).toUpperCase()).join(" · ")} ·{" "}
                      {b.videos_per_day}/day
                    </Text>
                  </View>
                  <View style={[s.brandPill, { backgroundColor: b.paused ? `${t.warn}14` : `${t.ok}14` }]}>
                    <Text style={[s.brandPillText, { color: b.paused ? t.warn : t.ok }]}>
                      {b.paused ? "Paused" : "Live"}
                    </Text>
                  </View>
                  <ChevronRight size={15} color={t.faint} />
                </FlatRow>
              </Pressable>
            ))
          )}
        </Surface>

        {/* ------------------------------------------------------ upcoming -- */}
        <Text style={s.sectionTitle}>Upcoming content</Text>
        {queue === null ? (
          <Surface padding={14}>
            <Skeleton height={13} />
            <Skeleton height={11} width="45%" style={{ marginTop: 8 }} />
          </Surface>
        ) : upcoming.length === 0 ? (
          <EmptyState
            title="Queue is clear"
            hint="Published and failed items are not upcoming. New scrapes refill the queue."
          />
        ) : (
          <Surface padding={4}>
            {upcoming.map((item, i) => (
              <Pressable
                key={item.id}
                onPress={() => router.push(`/video/${item.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.title ?? "video"}`}
              >
                <FlatRow style={[s.upcomingRow, i > 0 && s.hairline]}>
                  {item.thumbnail_url ? (
                    <Image source={{ uri: item.thumbnail_url }} style={s.thumb} resizeMode="cover" />
                  ) : (
                    <View style={[s.thumb, s.thumbFallback]}>
                      <Film size={15} color={t.faint} />
                    </View>
                  )}
                  <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                    <Text style={s.upcomingTitle} numberOfLines={2}>
                      {item.title || "(untitled)"}
                    </Text>
                    <View style={s.itemChips}>
                      {(["youtube", "instagram", "facebook"] as const).map((p) =>
                        item[p] ? <StatusChip key={p} status={item[p]!} /> : null,
                      )}
                    </View>
                  </View>
                  <ChevronRight size={15} color={t.faint} />
                </FlatRow>
              </Pressable>
            ))}
          </Surface>
        )}

        {/* ------------------------------------------------------ activity -- */}
        {logs.length > 0 ? (
          <>
            <Text style={s.sectionTitle}>Recent activity</Text>
            <Surface padding={4}>
              {logs.map((log, i) => (
                <Pressable key={log.id} onPress={() => router.push("/activity")}>
                  <FlatRow style={[s.logRow, i > 0 && s.hairline]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={s.logTitle} numberOfLines={1}>
                        {eventTitle(log)}
                      </Text>
                      <Text style={s.logMeta} numberOfLines={1}>
                        {formatTime(log.created_at)} · {log.source}
                      </Text>
                    </View>
                    <ChevronRight size={14} color={t.faint} />
                  </FlatRow>
                </Pressable>
              ))}
            </Surface>
          </>
        ) : null}

        <View style={{ height: 92 }} />
      </ScrollView>

      <AppDrawer open={drawer} onClose={() => setDrawer(false)} email={email} workspace="All brands" />
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    appBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.s,
      paddingHorizontal: spacing.l,
      paddingVertical: spacing.s,
      backgroundColor: t.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.border,
    },
    iconBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.surface2,
    },
    wordmark: { flexDirection: "row", alignItems: "center", gap: 7 },
    wordmarkLogo: { width: 26, height: 26, borderRadius: 6 },
    wordmarkText: { color: t.text, fontSize: 13, fontWeight: "700", fontFamily: font.bold, letterSpacing: 2.2 },
    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: `${t.accent}14`,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { color: t.accent, fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
    content: { paddingHorizontal: spacing.l, paddingTop: spacing.s, paddingBottom: spacing.xl },
    workspaceRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      alignSelf: "flex-start",
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 18,
      paddingLeft: 5,
      paddingRight: 10,
      height: 34,
      marginBottom: spacing.m,
    },
    workspaceAvatar: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: t.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    workspaceAvatarText: { color: t.muted, fontSize: 10.5, fontWeight: "600", fontFamily: font.semiBold },
    workspaceName: { color: t.text, fontSize: 12, fontWeight: "600", fontFamily: font.semiBold, maxWidth: 220 },
    welcome: { marginBottom: spacing.m },
    greeting: { color: t.text, fontSize: 22, lineHeight: 29, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.4 },
    greetingSub: { color: t.muted, fontSize: 13, lineHeight: 19, marginTop: 2 , fontFamily: font.regular },
    statusLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
    statusDot: { width: 7, height: 7, borderRadius: 4 },
    statusText: { color: t.muted, fontSize: 11.5 , fontFamily: font.regular },
    quickRow: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
    quickPrimary: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: t.accent,
      paddingHorizontal: 13,
      height: 36,
      borderRadius: 10,
    },
    quickPrimaryText: { color: "#FFFFFF", fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
    quickChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 10,
      height: 36,
      borderRadius: 10,
    },
    quickChipText: { color: t.text, fontSize: 12, fontWeight: "500", fontFamily: font.medium },
    note: { fontSize: 11.5, marginTop: 8, lineHeight: 16 , fontFamily: font.regular },
    metricGrid: { flexDirection: "row" },
    metricCell: { flex: 1, padding: 12, gap: 2, minWidth: 0 },
    metricDivider: { height: StyleSheet.hairlineWidth, backgroundColor: t.border, marginHorizontal: 12 },
    metricValue: { color: t.text, fontSize: 26, lineHeight: 33, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.5 },
    metricLabel: { color: t.muted, fontSize: 12, lineHeight: 17, fontWeight: "500", fontFamily: font.medium },
    chartHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
    chartTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "600", fontFamily: font.semiBold },
    rangeRow: { flexDirection: "row", gap: 4 },
    rangeChip: { paddingHorizontal: 9, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    rangeText: { color: "rgba(255,255,255,0.85)", fontSize: 10.5, fontWeight: "600", fontFamily: font.semiBold },
    chartRow: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
    chartFoot: { color: "rgba(255,255,255,0.6)", fontSize: 10.5, marginTop: 10 , fontFamily: font.regular },
    pipelineRow: { flexDirection: "row", alignItems: "stretch" },
    pipelineStage: { flex: 1, alignItems: "center", gap: 3, minWidth: 0 },
    pipelineDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: t.border },
    pipelineValue: { color: t.text, fontSize: 15, fontWeight: "600", fontFamily: font.semiBold },
    pipelineLabel: { color: t.muted, fontSize: 10 , fontFamily: font.regular },
    sectionTitle: {
      color: t.text,
      fontSize: 16,
      lineHeight: 22,
      fontWeight: "600", fontFamily: font.semiBold,
      marginTop: spacing.l,
      marginBottom: 8,
    },
    brandRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      paddingVertical: 11,
      paddingHorizontal: 10,
    },
    hairline: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border },
    brandAvatar: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: `${t.accent}0F`,
      alignItems: "center",
      justifyContent: "center",
    },
    brandAvatarText: { color: t.accent, fontSize: 13, fontWeight: "600", fontFamily: font.semiBold },
    brandName: { color: t.text, fontSize: 13.5, fontWeight: "600", fontFamily: font.semiBold },
    brandMeta: { color: t.muted, fontSize: 11, marginTop: 2 , fontFamily: font.regular },
    brandPill: { paddingHorizontal: 8, height: 22, borderRadius: 11, justifyContent: "center" },
    brandPillText: { fontSize: 10.5, fontWeight: "600", fontFamily: font.semiBold },
    upcomingRow: { flexDirection: "row", alignItems: "center", gap: 11, padding: 10 },
    thumb: { width: 44, height: 56, borderRadius: 8, backgroundColor: t.surface2 },
    thumbFallback: { alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: t.border },
    upcomingTitle: { color: t.text, fontSize: 13, lineHeight: 18, fontWeight: "500", fontFamily: font.medium },
    itemChips: { flexDirection: "row", gap: 5, flexWrap: "wrap" },
    logRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 10,
    },
    logTitle: { color: t.text, fontSize: 13, fontWeight: "500", fontFamily: font.medium },
    logMeta: { color: t.faint, fontSize: 11, marginTop: 2, textTransform: "capitalize" , fontFamily: font.regular },
    emptyText: { color: t.muted, fontSize: 12.5, lineHeight: 18 , fontFamily: font.regular },
    emptyCta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      alignSelf: "flex-start",
      marginTop: 10,
      backgroundColor: t.accent,
      paddingHorizontal: 12,
      height: 32,
      borderRadius: 9,
    },
    emptyCtaText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600", fontFamily: font.semiBold },
  });
