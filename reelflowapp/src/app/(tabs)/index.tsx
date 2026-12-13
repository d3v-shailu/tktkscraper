import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  AlertTriangle,
  ChevronRight,
  Moon,
  Play,
  Radio,
  RefreshCw,
  Sun,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { GlassCard, SectionHead } from "@/components/glass";
import { HeroAction, HeroPill, HeroStat, ScreenHero } from "@/components/hero";
import { Avatar, EmptyState, Reveal, Skeleton, StatusChip } from "@/components/ui";
import { requestRun } from "@/lib/account";
import {
  getBrands,
  getOverview,
  getQueue,
  getWorkerStatus,
  type Brand,
  type Overview,
  type QueueItem,
  type WorkerStatus,
} from "@/lib/api";
import { spacing, useTheme, type Palette } from "@/lib/theme";

export default function HomeScreen() {
  const { palette: t, toggle: toggleTheme, mode } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();

  const [overview, setOverview] = useState<Overview | null>(null);
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [worker, setWorker] = useState<WorkerStatus | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [runBusy, setRunBusy] = useState(false);
  const [runNote, setRunNote] = useState("");

  const load = useCallback(async () => {
    const [o, q, b, w] = await Promise.all([
      getOverview().catch(() => null),
      getQueue().catch(() => []),
      getBrands().catch(() => []),
      getWorkerStatus().catch(() => null),
    ]);
    setOverview(o);
    setQueue(q.slice(0, 8));
    setBrands(b);
    setWorker(w);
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

  const successLabel =
    overview?.successRate != null ? `${Math.round(overview.successRate * 100)}%` : "—";

  return (
    <View style={s.safe}>
      <ScreenHero
        eyebrow={workerLive ? "Automation live" : "Automation idle"}
        title="ReelFlow"
        subtitle={
          overview
            ? `${overview.brands} brand${overview.brands === 1 ? "" : "s"} · ${overview.queued} in queue · ${overview.uploadedToday} published today`
            : "Reading your pipeline…"
        }
        right={
          <>
            <HeroAction label="Refresh" onPress={refresh}>
              <RefreshCw size={15} color="#FFFFFF" />
            </HeroAction>
            <HeroAction
              label={mode === "atlas" ? "Switch to dark theme" : "Switch to light theme"}
              onPress={() => toggleTheme()}
            >
              {mode === "atlas" ? (
                <Moon size={15} color="#FFFFFF" />
              ) : (
                <Sun size={15} color="#FFFFFF" />
              )}
            </HeroAction>
          </>
        }
      >
        <View style={s.statRow}>
          {overview ? (
            <>
              <HeroStat label="Queued" value={String(overview.queued)} />
              <HeroStat label="Last 24h" value={String(overview.uploadedToday)} />
              <HeroStat label="Failed" value={String(overview.failed)} />
              <HeroStat label="Success" value={successLabel} />
            </>
          ) : (
            [0, 1, 2, 3].map((i) => (
              <View key={i} style={s.statSkeleton}>
                <Skeleton height={20} />
                <Skeleton height={8} style={{ marginTop: 6 }} />
              </View>
            ))
          )}
        </View>
        <View style={s.heroActions}>
          <HeroPill
            label={runBusy ? "Starting…" : "Run now"}
            onPress={runNow}
            icon={<Play size={12} color="#3B2FA8" fill="#3B2FA8" />}
          />
          <Pressable onPress={() => router.push("/(tabs)/queue")} style={s.heroLink}>
            <Text style={s.heroLinkText}>Open queue</Text>
            <ChevronRight size={13} color="rgba(255,255,255,0.9)" />
          </Pressable>
        </View>
      </ScreenHero>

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
        <Animated.View entering={FadeInDown.duration(320)}>
          <GlassCard padding={14}>
            <View style={s.workerRow}>
              <View
                style={[
                  s.workerIcon,
                  {
                    backgroundColor: workerLive ? `${t.ok}18` : `${t.warn}18`,
                    borderColor: workerLive ? `${t.ok}44` : `${t.warn}44`,
                  },
                ]}
              >
                <Radio size={15} color={workerLive ? t.ok : t.warn} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.workerTitle}>
                  {workerLive ? "Worker online" : "Worker offline"}
                </Text>
                <Text style={s.workerHint}>
                  Last heartbeat {heartbeat}
                  {worker?.schemaVersion ? ` · schema v${worker.schemaVersion}` : ""}
                </Text>
              </View>
              <View
                style={[
                  s.workerBadge,
                  { backgroundColor: workerLive ? `${t.ok}18` : `${t.warn}18` },
                ]}
              >
                <Text style={[s.workerBadgeText, { color: workerLive ? t.ok : t.warn }]}>
                  {workerLive ? "running" : worker?.seenSeconds != null ? "idle" : "no data"}
                </Text>
              </View>
            </View>
            {runNote ? (
              <Text
                style={[
                  s.workerHint,
                  {
                    color: runNote.startsWith("Run requested") ? t.ok : t.err,
                    marginTop: 8,
                  },
                ]}
              >
                {runNote}
              </Text>
            ) : null}
          </GlassCard>
        </Animated.View>

        {brands.length > 0 ? (
          <>
            <SectionHead
              title="Brands"
              right={
                <Pressable onPress={() => router.push("/(tabs)/brands")} hitSlop={8}>
                  <Text style={s.seeAll}>See all</Text>
                </Pressable>
              }
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.brandStrip}
            >
              {brands.map((b, i) => (
                <Reveal key={b.id} delay={i * 40}>
                  <Pressable
                    onPress={() => router.push(`/brand/${b.id}`)}
                    style={({ pressed }) => [s.brandCard, { opacity: pressed ? 0.85 : 1 }]}
                  >
                    <Avatar name={b.name} size={44} />
                    <Text numberOfLines={1} style={s.brandName}>
                      {b.name}
                    </Text>
                    <View style={s.brandMetaRow}>
                      <View
                        style={[
                          s.brandDot,
                          { backgroundColor: b.paused ? t.warn : t.ok },
                        ]}
                      />
                      <Text style={s.brandMeta}>
                        {b.paused ? "paused" : `${b.videos_per_day}/day`}
                      </Text>
                    </View>
                  </Pressable>
                </Reveal>
              ))}
            </ScrollView>
          </>
        ) : null}

        <SectionHead
          title="Up next"
          right={
            <Pressable onPress={() => router.push("/(tabs)/queue")} hitSlop={8}>
              <Text style={s.seeAll}>See all</Text>
            </Pressable>
          }
        />

        {queue === null ? (
          [0, 1, 2].map((i) => (
            <View key={i} style={s.item}>
              <GlassCard padding={14}>
                <View style={s.itemRow}>
                  <Skeleton width={38} height={38} style={{ borderRadius: 19 }} />
                  <View style={s.itemBody}>
                    <Skeleton height={13} />
                    <Skeleton height={10} style={{ marginTop: 8, width: "55%" }} />
                  </View>
                </View>
              </GlassCard>
            </View>
          ))
        ) : queue.length === 0 ? (
          <EmptyState
            title="Nothing queued yet"
            hint="The worker fills the queue from your TikTok profiles on its scrape cycle."
          />
        ) : (
          queue.map((item, index) => (
            <Reveal key={item.id} delay={Math.min(index * 35, 240)} style={s.item}>
              <Pressable
                onPress={() => router.push(`/video/${item.id}`)}
                style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
              >
                <GlassCard padding={13}>
                  <View style={s.itemRow}>
                    <Avatar name={item.title || "RF"} size={38} ring={false} />
                    <View style={s.itemBody}>
                      <Text numberOfLines={2} style={s.itemTitle}>
                        {item.title || "(untitled)"}
                      </Text>
                      <View style={s.itemChips}>
                        {(["youtube", "instagram", "facebook"] as const).map((p) =>
                          item[p] ? <StatusChip key={p} status={item[p]!} /> : null,
                        )}
                      </View>
                    </View>
                    <View style={s.itemRank}>
                      <Text style={s.itemRankText}>#{index + 1}</Text>
                    </View>
                    <ChevronRight size={15} color={t.faint} />
                  </View>
                </GlassCard>
              </Pressable>
            </Reveal>
          ))
        )}

        {overview && overview.failed > 0 ? (
          <Reveal style={s.failNote}>
            <GlassCard padding={12}>
              <View style={s.itemRow}>
                <AlertTriangle size={14} color={t.err} />
                <Text style={s.failText}>
                  {overview.failed} failed upload{overview.failed === 1 ? "" : "s"} — retry from the
                  web dashboard
                </Text>
              </View>
            </GlassCard>
          </Reveal>
        ) : null}
      </ScrollView>
    </View>
  );
}

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    statRow: { flexDirection: "row", gap: 8 },
    statSkeleton: {
      flex: 1,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: "rgba(255,255,255,0.15)",
    },
    heroActions: { flexDirection: "row", alignItems: "center", gap: spacing.m, marginTop: spacing.m },
    heroLink: { flexDirection: "row", alignItems: "center", gap: 4 },
    heroLinkText: { color: "rgba(255,255,255,0.9)", fontSize: 12.5, fontWeight: "700" },
    content: { paddingHorizontal: spacing.xl, paddingBottom: 110, paddingTop: spacing.s, gap: spacing.s },
    workerRow: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    workerIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    workerTitle: { color: t.text, fontSize: 13.5, fontWeight: "700" },
    workerHint: { color: t.muted, fontSize: 11.5, marginTop: 2, lineHeight: 16 },
    workerBadge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
    workerBadgeText: { fontSize: 10.5, fontWeight: "700" },
    seeAll: { color: t.accent, fontSize: 12, fontWeight: "700" },
    brandStrip: { gap: spacing.s, paddingBottom: spacing.s },
    brandCard: {
      width: 104,
      padding: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      alignItems: "center",
      gap: 6,
      shadowColor: t.shadow,
      shadowOpacity: 0.05,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: 1,
    },
    brandName: { color: t.text, fontSize: 11.5, fontWeight: "700", maxWidth: 84 },
    brandMetaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    brandDot: { width: 6, height: 6, borderRadius: 3 },
    brandMeta: { color: t.muted, fontSize: 10 },
    item: {},
    itemRow: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    itemBody: { flex: 1, gap: 6 },
    itemTitle: { color: t.text, fontSize: 13.5, fontWeight: "600", lineHeight: 18 },
    itemChips: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
    itemRank: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: t.surface2,
      borderWidth: 1,
      borderColor: t.border,
    },
    itemRankText: { color: t.muted, fontSize: 10.5, fontWeight: "700" },
    failNote: { marginTop: spacing.s },
    failText: { color: t.muted, fontSize: 11.5, flex: 1, lineHeight: 16 },
  });
