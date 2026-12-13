import { router, useFocusEffect } from "expo-router";
import { Activity, AlertTriangle, CheckCircle2, Moon, Play, Radio, RefreshCw, Sun } from "lucide-react-native";
import { useCallback, useState, useMemo } from "react";
import * as Haptics from "expo-haptics";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { GlassCard, GlassView, SectionHead } from "@/components/glass";
import { Avatar, EmptyState, IconBtn, Label, PulseDot, PressableScale, Reveal, Skeleton, StatusChip } from "@/components/ui";
import { getBrands, getOverview, getQueue, getWorkerStatus, type Brand, type Overview, type QueueItem, type WorkerStatus } from "@/lib/api";
import { requestRun } from "@/lib/account";
import { useTheme, spacing, type Palette } from "@/lib/theme";

/** Compact stat tile used in the hero grid. */
function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  const t = useTheme().palette;
  return (
    <GlassCard padding={14} style={styles.stat}>
      <View style={styles.statIconWrap}>
        <Text style={[styles.statValue, { color: tone }]}>{value}</Text>
      </View>
      <Label>{label}</Label>
    </GlassCard>
  );
}

export default function HomeScreen() {
  const { palette: t, toggle: toggleTheme, mode } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [worker, setWorker] = useState<WorkerStatus | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [runBusy, setRunBusy] = useState(false);
  const [runNote, setRunNote] = useState("");

  const load = useCallback(async () => {
    try {
      const [o, q, b, w] = await Promise.all([getOverview(), getQueue(), getBrands(), getWorkerStatus()]);
      setOverview(o);
      setQueue(q.slice(0, 8));
      setBrands(b);
      setWorker(w);
    } catch {
      /* keep last data */
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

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
  const workerLabel = workerLive
    ? "worker live"
    : worker?.seenSeconds != null
      ? `worker ${Math.round(worker.seenSeconds / 60)}m ago`
      : "no worker yet";

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <FlatList
        data={queue ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} />}
        ListHeaderComponent={
          <View>
            {/* ------------------------------------------------------- top bar -- */}
            <View style={s.appBar}>
              <View style={s.brandRow}>
                <GlassView radius={12} style={s.logoWrap}>
                  <Play size={14} color={t.accent} fill={t.accent} />
                </GlassView>
                <View>
                  <Text style={s.wordmark}>ReelFlow</Text>
                  <View style={s.liveWrap}>
                    <PulseDot color={workerLive ? t.ok : t.warn} size={6} />
                    <Text style={[s.liveText, { color: workerLive ? t.ok : t.warn }]}>{workerLabel}</Text>
                  </View>
                </View>
              </View>
              <View style={s.appBarRight}>
                <IconBtn onPress={refresh} hitSlop={8}>
                  <RefreshCw size={20} color={t.muted} />
                </IconBtn>
                <IconBtn onPress={() => toggleTheme()} hitSlop={8}>
                  {mode === "atlas" ? <Moon size={20} color={t.muted} /> : <Sun size={20} color={t.muted} />}
                </IconBtn>
              </View>
            </View>

            {/* ------------------------------------------------- hero + stats -- */}
            <Animated.View entering={FadeInDown.duration(360)}>
              <GlassCard padding={18} style={s.hero}>
                <View style={s.heroRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.heroTitle}>Your content, on autopilot</Text>
                    <Text style={s.heroHint}>
                      {overview ? `${overview.brands} brand${overview.brands === 1 ? "" : "s"} · ${overview.queued} in queue` : "loading…"}
                    </Text>
                  </View>
                  <PressableScale onPress={runNow} disabled={runBusy}>
                    <View style={[s.heroBtn, { backgroundColor: t.accent, opacity: runBusy ? 0.6 : 1 }]}>
                      <Play size={13} color="#FFFFFF" fill="#FFFFFF" />
                      <Text style={s.heroBtnText}>{runBusy ? "…" : "Run now"}</Text>
                    </View>
                  </PressableScale>
                </View>

                <View style={s.statGrid}>
                  {overview ? (
                    <>
                      <Stat label="queued" value={String(overview.queued)} tone={t.accent} />
                      <Stat label="last 24h" value={String(overview.uploadedToday)} tone={t.ok} />
                      <Stat label="failed" value={String(overview.failed)} tone={overview.failed ? t.err : t.muted} />
                      <Stat
                        label="success"
                        value={overview.successRate != null ? `${Math.round(overview.successRate * 100)}%` : "—"}
                        tone={t.accent3}
                      />
                    </>
                  ) : (
                    <>
                      {[0, 1, 2, 3].map((i) => (
                        <View key={i} style={styles.stat}>
                          <Skeleton height={26} />
                          <Skeleton height={8} style={{ marginTop: 6 }} />
                        </View>
                      ))}
                    </>
                  )}
                </View>
              </GlassCard>
            </Animated.View>

            {/* ------------------------------------------------ worker panel -- */}
            <Animated.View entering={FadeIn.duration(320).delay(80)}>
              <GlassCard padding={14} style={s.workerCard}>
                <View style={s.workerRow}>
                  <Radio size={15} color={workerLive ? t.ok : t.warn} />
                  <Text style={s.workerTitle}>Automation</Text>
                  <View style={[s.workerBadge, { backgroundColor: workerLive ? `${t.ok}18` : `${t.warn}18` }]}>
                    <Text style={[s.workerBadgeText, { color: workerLive ? t.ok : t.warn }]}>
                      {workerLive ? "running" : worker?.seenSeconds != null ? "idle" : "no heartbeat"}
                    </Text>
                  </View>
                </View>
                <Text style={s.workerHint}>
                  {worker?.seenSeconds != null
                    ? `Last heartbeat ${Math.round(worker.seenSeconds / 60)} min ago${worker.schemaVersion ? ` · schema v${worker.schemaVersion}` : ""}`
                    : "The worker has not reported yet — start it to begin automating."}
                </Text>
                {runNote ? (
                  <Text style={[s.workerHint, { color: runNote.startsWith("Run requested") ? t.ok : t.err, marginTop: 6 }]}>
                    {runNote}
                  </Text>
                ) : null}
              </GlassCard>
            </Animated.View>

            {/* ------------------------------------------------------ brands -- */}
            {brands.length > 0 ? (
              <View>
                <SectionHead
                  title="Brands"
                  right={
                    <Pressable onPress={() => router.push("/(tabs)/brands")}>
                      <Text style={s.seeAll}>See all</Text>
                    </Pressable>
                  }
                />
                <View style={s.brandStrip}>
                  {brands.slice(0, 6).map((b, i) => (
                    <Reveal key={b.id} delay={i * 40} style={s.brandItem}>
                      <PressableScale onPress={() => router.push(`/brand/${b.id}`)}>
                        <Avatar name={b.name} size={52} />
                        <Text numberOfLines={1} style={s.brandName}>{b.name.split(" ")[0]}</Text>
                        <View style={[s.brandDot, { backgroundColor: b.paused ? t.warn : t.ok }]} />
                      </PressableScale>
                    </Reveal>
                  ))}
                </View>
              </View>
            ) : null}

            {/* ---------------------------------------------------- upcoming -- */}
            <SectionHead
              title="Up next"
              right={
                <Pressable onPress={() => router.push("/(tabs)/queue")}>
                  <Text style={s.seeAll}>See all</Text>
                </Pressable>
              }
            />
          </View>
        }
        renderItem={({ item, index }) => (
          <Reveal delay={Math.min(index * 40, 240)} style={s.item}>
            <PressableScale onPress={() => router.push(`/video/${item.id}`)}>
              <GlassCard padding={14}>
                <View style={s.itemRow}>
                  <Avatar name={item.title || "RF"} size={40} ring={false} />
                  <View style={styles.itemBody}>
                    <Text numberOfLines={2} style={s.itemTitle}>{item.title || "(untitled)"}</Text>
                    <View style={s.itemChips}>
                      {(["youtube", "instagram", "facebook"] as const).map((p) =>
                        item[p] ? <StatusChip key={p} status={item[p]!} /> : null,
                      )}
                    </View>
                  </View>
                  <View style={s.itemRank}>
                    <Text style={s.itemRankText}>#{index + 1}</Text>
                  </View>
                </View>
              </GlassCard>
            </PressableScale>
          </Reveal>
        )}
        ListEmptyComponent={
          queue === null ? (
            <View style={s.item}>
              <GlassCard padding={14}>
                <View style={s.itemRow}>
                  <Skeleton width={40} height={40} style={{ borderRadius: 20 }} />
                  <View style={styles.itemBody}>
                    <Skeleton height={13} />
                    <Skeleton height={10} style={{ marginTop: 8, width: "60%" }} />
                  </View>
                </View>
              </GlassCard>
            </View>
          ) : (
            <EmptyState
              title="Nothing queued yet"
              hint="The worker fills the queue from your TikTok profiles on its scrape cycle."
            />
          )
        }
        ListFooterComponent={
          overview && overview.failed > 0 ? (
            <Reveal style={s.failNote}>
              <GlassCard padding={12}>
                <View style={s.failRow}>
                  <AlertTriangle size={14} color={t.err} />
                  <Text style={s.failText}>
                    {overview.failed} failed upload{overview.failed === 1 ? "" : "s"} — retry from the web dashboard
                  </Text>
                </View>
              </GlassCard>
            </Reveal>
          )
            : undefined
        }
      />
    </SafeAreaView>
  );
}


/** Color-neutral styles shared with components defined outside makeStyles. */
const styles = StyleSheet.create({
  stat: { flex: 1, alignItems: "center", gap: 4, padding: 12 },
  statIconWrap: { minHeight: 30, justifyContent: "center" },
  statValue: { fontSize: 22, fontWeight: "800", letterSpacing: -0.6, fontVariant: ["tabular-nums"] as never },
  itemBody: { flex: 1 },
});

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    content: { paddingBottom: 96 },
    appBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: spacing.l,
      paddingTop: spacing.s,
      paddingBottom: spacing.m,
    },
    brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.s },
    logoWrap: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
    wordmark: { color: t.text, fontSize: 19, fontWeight: "800", letterSpacing: -0.5 },
    liveWrap: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 },
    liveText: { fontSize: 10.5, fontWeight: "700" },
    appBarRight: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    hero: { marginHorizontal: spacing.l },
    heroRow: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    heroTitle: { color: t.text, fontSize: 17, fontWeight: "800", letterSpacing: -0.4 },
    heroHint: { color: t.muted, fontSize: 12, marginTop: 3 },
    heroBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
    heroBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
    statGrid: { flexDirection: "row", gap: 8, marginTop: 16 },
    stat: { flex: 1, alignItems: "center", gap: 4, padding: 12 },
    statIconWrap: { minHeight: 30, justifyContent: "center" },
    statValue: { fontSize: 22, fontWeight: "800", letterSpacing: -0.6, fontVariant: ["tabular-nums"] as never },
    workerCard: { marginHorizontal: spacing.l, marginTop: 10 },
    workerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    workerTitle: { color: t.text, fontSize: 13.5, fontWeight: "700", flex: 1 },
    workerBadge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
    workerBadgeText: { fontSize: 10.5, fontWeight: "700" },
    workerHint: { color: t.muted, fontSize: 11.5, lineHeight: 16, marginTop: 6 },
    brandStrip: { flexDirection: "row", paddingHorizontal: spacing.l, paddingVertical: spacing.xs, gap: spacing.l },
    brandItem: { alignItems: "center", width: 64 },
    brandName: { color: t.muted, fontSize: 10.5, marginTop: 6, maxWidth: 64 },
    brandDot: { width: 7, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: t.bg, marginTop: -12 },
    seeAll: { color: t.accent, fontSize: 12.5, fontWeight: "700" },
    item: { paddingHorizontal: spacing.l, paddingVertical: 5 },
    itemRow: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    itemTitle: { color: t.text, fontSize: 13.5, fontWeight: "600", lineHeight: 18 },
    itemChips: { flexDirection: "row", gap: 5, marginTop: 5, flexWrap: "wrap" },
    itemRank: { alignSelf: "flex-start", backgroundColor: t.surface2, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
    itemRankText: { color: t.faint, fontSize: 10.5, fontWeight: "700", fontVariant: ["tabular-nums"] as never },
    failNote: { paddingHorizontal: spacing.l, paddingVertical: spacing.m },
    failRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    failText: { color: t.err, fontSize: 12, flex: 1, lineHeight: 17 },
  });
