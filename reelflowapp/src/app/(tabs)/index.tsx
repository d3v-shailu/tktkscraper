import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Film,
  ListChecks,
  Menu,
  Play,
  Plus,
  Radio,
  Send,
  Sparkles,
  Store,
  XCircle,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassCard, SectionHead } from "@/components/glass";
import { AppDrawer } from "@/components/drawer";
import { Avatar, EmptyState, Reveal, Skeleton, StatusChip } from "@/components/ui";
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
import { spacing, useTheme, type Palette } from "@/lib/theme";

function Metric({
  icon,
  value,
  label,
  context,
  tone,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  context?: string;
  tone?: string;
}) {
  const t = useTheme().palette;
  const s = useMemo(() => makeStyles(t), [t]);
  return (
    <GlassCard padding={14} style={s.metric}>
      <View style={[s.metricIcon, { backgroundColor: `${tone ?? t.accent}14` }]}>{icon}</View>
      <Text style={[s.metricValue, tone ? { color: tone } : null]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={s.metricLabel} numberOfLines={1}>
        {label}
      </Text>
      {context ? (
        <Text style={s.metricContext} numberOfLines={1}>
          {context}
        </Text>
      ) : null}
    </GlassCard>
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
  const [email, setEmail] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [runBusy, setRunBusy] = useState(false);
  const [runNote, setRunNote] = useState("");
  const [drawer, setDrawer] = useState(false);

  const load = useCallback(async () => {
    const [o, q, b, w, l, mail] = await Promise.all([
      getOverview().catch(() => null),
      getQueue().catch(() => []),
      getBrands().catch(() => []),
      getWorkerStatus().catch(() => null),
      listLogs({ from: 0, to: 2 }).catch(() => []),
      getSessionEmail().catch(() => null),
    ]);
    setOverview(o);
    setQueue(q.slice(0, 5));
    setBrands(b);
    setWorker(w);
    setLogs(l);
    setEmail(mail);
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
      setRunNote("Run requested — the worker starts within a minute.");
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

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const workspace = brands.length === 1 ? brands[0].name : "All brands";

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      {/* ---------------------------------------------------------- app bar -- */}
      <View style={s.appBar}>
        <Pressable
          onPress={() => setDrawer(true)}
          style={s.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Open navigation"
        >
          <Menu size={18} color={t.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.appBarTitle} numberOfLines={1}>
            {workspace}
          </Text>
          <Text style={s.appBarSub} numberOfLines={1}>
            {workerLive ? "Automation running" : "Automation idle"}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/activity")}
          style={s.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Open activity log"
        >
          <Bell size={17} color={t.text} />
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
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={t.accent}
            colors={[t.accent]}
          />
        }
      >
        <View style={s.greeting}>
          <Text style={s.greetingTitle}>{greeting}</Text>
          <Text style={s.greetingSub}>{today}</Text>
        </View>

        {/* --------------------------------------------------- quick actions -- */}
        <View style={s.quickRow}>
          <Pressable
            onPress={runNow}
            disabled={runBusy}
            style={({ pressed }) => [s.quickPrimary, { opacity: pressed || runBusy ? 0.85 : 1 }]}
          >
            <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
            <Text style={s.quickPrimaryText}>{runBusy ? "Starting…" : "Run automation"}</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/brand/new")}
            style={({ pressed }) => [s.quickChip, { opacity: pressed ? 0.8 : 1 }]}
          >
            <Plus size={13} color={t.text} />
            <Text style={s.quickChipText}>Brand</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/(tabs)/queue")}
            style={({ pressed }) => [s.quickChip, { opacity: pressed ? 0.8 : 1 }]}
          >
            <Film size={13} color={t.text} />
            <Text style={s.quickChipText}>Content</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/(tabs)/calendar")}
            style={({ pressed }) => [s.quickChip, { opacity: pressed ? 0.8 : 1 }]}
          >
            <CalendarDays size={13} color={t.text} />
            <Text style={s.quickChipText}>Calendar</Text>
          </Pressable>
        </View>
        {runNote ? (
          <Text
            style={[
              s.note,
              { color: runNote.startsWith("Run requested") ? t.ok : t.err },
            ]}
          >
            {runNote}
          </Text>
        ) : null}

        {/* -------------------------------------------------------- metrics -- */}
        {overview ? (
          <View style={s.metricRow}>
            <Metric
              icon={<Film size={14} color={t.accent} />}
              value={String(overview.queued)}
              label="Queued"
              context="waiting to publish"
            />
            <Metric
              icon={<CheckCircle2 size={14} color={t.ok} />}
              value={String(overview.uploadedToday)}
              label="Published"
              context="last 24 hours"
              tone={t.text}
            />
          </View>
        ) : (
          <View style={s.metricRow}>
            {[0, 1].map((i) => (
              <GlassCard key={i} padding={14} style={s.metric}>
                <Skeleton height={16} width={28} />
                <Skeleton height={20} style={{ marginTop: 8 }} />
                <Skeleton height={9} style={{ marginTop: 6 }} />
              </GlassCard>
            ))}
          </View>
        )}
        {overview ? (
          <View style={s.metricRow}>
            <Metric
              icon={<XCircle size={14} color={overview.failed ? t.err : t.muted} />}
              value={String(overview.failed)}
              label="Failed"
              context={overview.failed ? "needs attention" : "all clear"}
              tone={overview.failed ? t.err : t.text}
            />
            <Metric
              icon={<Send size={14} color={t.accent3} />}
              value={overview.successRate != null ? `${Math.round(overview.successRate * 100)}%` : "N/A"}
              label="Success rate"
              context={overview.successRate != null ? "across platforms" : "no data yet"}
              tone={t.text}
            />
          </View>
        ) : null}

        {/* --------------------------------------------------------- worker -- */}
        <GlassCard padding={14}>
          <View style={s.workerRow}>
            <View
              style={[
                s.workerIcon,
                {
                  backgroundColor: workerLive ? `${t.ok}14` : `${t.warn}14`,
                },
              ]}
            >
              <Radio size={15} color={workerLive ? t.ok : t.warn} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.workerTitle}>
                Worker {workerLive ? "online" : "offline"}
              </Text>
              <Text style={s.workerHint}>
                Last heartbeat {heartbeat}
                {worker?.schemaVersion ? ` · schema v${worker.schemaVersion}` : ""}
              </Text>
            </View>
            <Pressable onPress={() => router.push("/settings")} hitSlop={8}>
              <ChevronRight size={16} color={t.faint} />
            </Pressable>
          </View>
        </GlassCard>

        {/* --------------------------------------------------------- brands -- */}
        <SectionHead
          title="Active brands"
          right={
            <Pressable onPress={() => router.push("/(tabs)/brands")} hitSlop={8}>
              <Text style={s.seeAll}>View all</Text>
            </Pressable>
          }
        />
        {brands.length === 0 ? (
          <GlassCard padding={16}>
            <Text style={s.emptyText}>
              No brands yet. Create one to start collecting and publishing content.
            </Text>
            <Pressable onPress={() => router.push("/brand/new")} style={s.emptyCta}>
              <Plus size={13} color="#FFFFFF" />
              <Text style={s.emptyCtaText}>Create brand</Text>
            </Pressable>
          </GlassCard>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.brandStrip}>
            {brands.map((b, i) => (
              <Reveal key={b.id} delay={i * 30}>
                <Pressable
                  onPress={() => router.push(`/brand/${b.id}`)}
                  style={({ pressed }) => [s.brandCard, { opacity: pressed ? 0.85 : 1 }]}
                >
                  <View style={s.brandTop}>
                    <Avatar name={b.name} size={34} ring={false} />
                    <View
                      style={[
                        s.brandDot,
                        { backgroundColor: b.paused ? t.warn : t.ok },
                      ]}
                    />
                  </View>
                  <Text numberOfLines={1} style={s.brandName}>
                    {b.name}
                  </Text>
                  <Text style={s.brandMeta}>
                    {b.videos_per_day}/day · {b.enabled_platforms.length} platforms
                  </Text>
                </Pressable>
              </Reveal>
            ))}
          </ScrollView>
        )}

        {/* ------------------------------------------------------ up next ---- */}
        <SectionHead
          title="Upcoming content"
          right={
            <Pressable onPress={() => router.push("/(tabs)/queue")} hitSlop={8}>
              <Text style={s.seeAll}>View all</Text>
            </Pressable>
          }
        />
        {queue === null ? (
          [0, 1, 2].map((i) => (
            <GlassCard key={i} padding={12} style={{ marginBottom: spacing.s }}>
              <Skeleton height={13} />
              <Skeleton height={10} width="45%" style={{ marginTop: 8 }} />
            </GlassCard>
          ))
        ) : queue.length === 0 ? (
          <EmptyState
            title="Queue is empty"
            hint="The worker fills it from your TikTok profiles on the next scrape."
          />
        ) : (
          queue.map((item, index) => (
            <Reveal key={item.id} delay={Math.min(index * 30, 150)}>
              <Pressable
                onPress={() => router.push(`/video/${item.id}`)}
                style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
              >
                <GlassCard padding={12} style={{ marginBottom: spacing.s }}>
                  <View style={s.itemRow}>
                    <View style={s.itemRank}>
                      <Text style={s.itemRankText}>{index + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={s.itemTitle}>
                        {item.title || "(untitled)"}
                      </Text>
                      <View style={s.itemChips}>
                        {(["youtube", "instagram", "facebook"] as const).map((p) =>
                          item[p] ? <StatusChip key={p} status={item[p]!} /> : null,
                        )}
                      </View>
                    </View>
                    <ChevronRight size={15} color={t.faint} />
                  </View>
                </GlassCard>
              </Pressable>
            </Reveal>
          ))
        )}

        {/* ------------------------------------------------------ activity --- */}
        {logs.length > 0 ? (
          <>
            <SectionHead
              title="Recent activity"
              right={
                <Pressable onPress={() => router.push("/activity")} hitSlop={8}>
                  <Text style={s.seeAll}>View all</Text>
                </Pressable>
              }
            />
            <GlassCard padding={12}>
              {logs.map((log, i) => (
                <View key={log.id} style={[s.logRow, i > 0 && { borderTopWidth: 1, borderTopColor: t.border }]}>
                  <Sparkles size={12} color={log.level === "error" ? t.err : t.muted} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.logText} numberOfLines={2}>
                      {log.message}
                    </Text>
                    <Text style={s.logMeta}>
                      {log.source} · {new Date(log.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </Text>
                  </View>
                </View>
              ))}
            </GlassCard>
          </>
        ) : null}

        <View style={{ height: 96 }} />
      </ScrollView>

      <AppDrawer
        open={drawer}
        onClose={() => setDrawer(false)}
        email={email}
        workspace={workspace}
      />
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
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.border,
      backgroundColor: t.surface,
    },
    iconBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.surface2,
      borderWidth: 1,
      borderColor: t.border,
    },
    appBarTitle: { color: t.text, fontSize: 14.5, fontWeight: "700", letterSpacing: -0.2 },
    appBarSub: { color: t.muted, fontSize: 11, marginTop: 1 },
    avatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: `${t.accent}16`,
      borderWidth: 1,
      borderColor: `${t.accent}33`,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { color: t.accent, fontSize: 13, fontWeight: "700" },
    content: { paddingHorizontal: spacing.l, paddingTop: spacing.m, paddingBottom: spacing.xl },
    greeting: { marginBottom: spacing.m },
    greetingTitle: { color: t.text, fontSize: 22, fontWeight: "700", letterSpacing: -0.5 },
    greetingSub: { color: t.muted, fontSize: 12.5, marginTop: 2 },
    quickRow: { flexDirection: "row", gap: spacing.s, alignItems: "center", flexWrap: "wrap" },
    quickPrimary: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: t.accent,
      paddingHorizontal: 14,
      height: 38,
      borderRadius: 10,
    },
    quickPrimaryText: { color: "#FFFFFF", fontSize: 12.5, fontWeight: "600" },
    quickChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 11,
      height: 38,
      borderRadius: 10,
    },
    quickChipText: { color: t.text, fontSize: 12, fontWeight: "500" },
    note: { fontSize: 11.5, marginTop: spacing.s, lineHeight: 16 },
    metricRow: { flexDirection: "row", gap: spacing.s, marginTop: spacing.s },
    metric: { flex: 1, minWidth: 0, gap: 2 },
    metricIcon: {
      width: 26,
      height: 26,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 6,
    },
    metricValue: { color: t.text, fontSize: 24, fontWeight: "700", letterSpacing: -0.6 },
    metricLabel: { color: t.text, fontSize: 11.5, fontWeight: "600" },
    metricContext: { color: t.muted, fontSize: 10.5 },
    workerRow: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    workerIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    workerTitle: { color: t.text, fontSize: 13, fontWeight: "600" },
    workerHint: { color: t.muted, fontSize: 11, marginTop: 2 },
    seeAll: { color: t.accent, fontSize: 11.5, fontWeight: "600" },
    brandStrip: { gap: spacing.s, paddingBottom: spacing.s },
    brandCard: {
      width: 132,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      gap: 6,
    },
    brandTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    brandDot: { width: 7, height: 7, borderRadius: 4 },
    brandName: { color: t.text, fontSize: 12, fontWeight: "600" },
    brandMeta: { color: t.muted, fontSize: 10 },
    emptyText: { color: t.muted, fontSize: 12.5, lineHeight: 18 },
    emptyCta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      alignSelf: "flex-start",
      marginTop: spacing.m,
      backgroundColor: t.accent,
      paddingHorizontal: 12,
      height: 34,
      borderRadius: 9,
    },
    emptyCtaText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
    itemRow: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    itemRank: {
      width: 24,
      height: 24,
      borderRadius: 7,
      backgroundColor: t.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    itemRankText: { color: t.muted, fontSize: 11, fontWeight: "600" },
    itemTitle: { color: t.text, fontSize: 13, fontWeight: "500" },
    itemChips: { flexDirection: "row", gap: 5, flexWrap: "wrap", marginTop: 5 },
    logRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 8 },
    logText: { color: t.text, fontSize: 12, lineHeight: 17 },
    logMeta: { color: t.faint, fontSize: 10.5, marginTop: 2, textTransform: "capitalize" },
  });
