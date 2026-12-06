import { router, useFocusEffect } from "expo-router";
import { Activity, Bell, Heart, MessageCircle, Moon, Play, Send, Sun, XCircle } from "lucide-react-native";
import { useCallback, useState, useMemo } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn } from "react-native-reanimated";
import {
  Avatar,
  Divider,
  IconBtn,
  Label,
  LikeButton,
  Logo,
  Panel,
  PulseDot,
  Reveal,
  StatusChip,
} from "@/components/ui";
import { getBrands, getOverview, getQueue, getWorkerStatus, type Brand, type Overview, type QueueItem, type WorkerStatus } from "@/lib/api";
import { useTheme, spacing, type Palette } from "@/lib/theme";

/* deterministic gradient per item, like a video thumbnail */
const GRADS = [
  ["#1c2410", "#0c1a18"],
  ["#101c26", "#0b0f1e"],
  ["#241c10", "#160d1c"],
  ["#0f1e14", "#101026"],
] as const;

function Thumb({ seed }: { seed: string }) {
  const { palette: tp } = useTheme();
  const ts = useMemo(() => makeStyles(tp), [tp]);
  const g = GRADS[seed.length % GRADS.length];
  return (
    <LinearGradient colors={g as unknown as readonly [string, string, ...string[]]} style={ts.thumb}>
      <View style={ts.thumbPlay}>
        <Play size={22} color={tp.text} fill={tp.text} />
      </View>
      <View style={ts.thumbDuration}>
        <Text style={ts.thumbDurationText}>0:{20 + (seed.length * 7) % 39}</Text>
      </View>
    </LinearGradient>
  );
}

export default function HomeScreen() {
  const { palette: t, toggle: toggleTheme, mode } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [worker, setWorker] = useState<WorkerStatus | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [o, q, b, w] = await Promise.all([getOverview(), getQueue(), getBrands(), getWorkerStatus()]);
      setOverview(o);
      setQueue(q.slice(0, 6));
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

  const workerLive = worker !== null && worker.seenSeconds !== null && worker.seenSeconds <= 900;

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <FlatList
        data={queue}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} />}
        ListHeaderComponent={
          <View>
            {/* ---------------------------------------------- top app bar (IG) -- */}
            <View style={s.appBar}>
              <View style={s.brandRow}>
                <Logo size={30} glow={false} />
                <Text style={s.wordmark}>ReelFlow</Text>
              </View>
              <View style={s.appBarRight}>
                <View style={s.liveWrap}>
                  <PulseDot color={workerLive ? t.ok : t.warn} size={7} />
                  <Text style={[s.liveText, { color: workerLive ? t.ok : t.warn }]}>
                    {workerLive ? "worker live" : worker?.seenSeconds != null ? `${Math.round(worker.seenSeconds / 60)}m ago` : "no worker"}
                  </Text>
                </View>
                <IconBtn onPress={() => toggleTheme()}>
                  {mode === "solar" ? <Moon size={22} color={t.text} /> : <Sun size={22} color={t.text} />}
                </IconBtn>
                <IconBtn onPress={() => router.push("/(tabs)/settings")}>
                  <Bell size={22} color={t.text} />
                </IconBtn>
              </View>
            </View>

            {/* ------------------------------------------------- stats strip -- */}
            <Animated.View entering={FadeIn.duration(500)} style={s.statsStrip}>
              {[
                { label: "queued", value: overview?.queued ?? 0, color: t.accent },
                { label: "24h", value: overview?.uploadedToday ?? 0, color: t.ok },
                { label: "failed", value: overview?.failed ?? 0, color: overview?.failed ? t.err : t.muted },
              ].map((st) => (
                <View key={st.label} style={s.statCell}>
                  <Text style={[s.statValue, { color: st.color }]}>{st.value}</Text>
                  <Label>{st.label}</Label>
                </View>
              ))}
              <View style={s.statCell}>
                <Text style={[s.statValue, { color: t.accent3 }]}>
                  {overview?.successRate != null ? `${Math.round(overview.successRate * 100)}%` : "—"}
                </Text>
                <Label>success</Label>
              </View>
            </Animated.View>

            {/* ------------------------------------------- stories row (IG) -- */}
            {brands.length > 0 ? (
              <View style={s.stories}>
                {brands.slice(0, 8).map((b, i) => (
                  <Reveal key={b.id} delay={i * 50} style={s.storyItem}>
                    <Pressable onPress={() => router.push("/(tabs)/brands")}>
                      <Avatar name={b.name} size={56} />
                      <Text numberOfLines={1} style={s.storyName}>{b.name.split(" ")[0]}</Text>
                    </Pressable>
                  </Reveal>
                ))}
              </View>
            ) : null}

            <View style={s.sectionHead}>
              <Label>feed · up next</Label>
              <Pressable onPress={() => router.push("/(tabs)/queue")}>
                <Text style={s.seeAll}>See all</Text>
              </Pressable>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={s.post}>
            {/* post header */}
            <View style={s.postHead}>
              <Avatar name={item.title || "ReelFlow"} size={36} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={s.postTitle}>{item.title || "(untitled)"}</Text>
                <Text style={s.postMeta}>queued · rank {item.queue_rank}</Text>
              </View>
              <StatusChip status={item.fully_done ? "uploaded" : (item.youtube ?? "queued")} />
            </View>

            {/* media */}
            <Thumb seed={item.id} />

            {/* action row (IG) */}
            <View style={s.actions}>
              <LikeButton />
              <IconBtn>
                <MessageCircle size={22} color={t.text} />
              </IconBtn>
              <IconBtn onPress={() => router.push("/(tabs)/queue")}>
                <Send size={21} color={t.text} />
              </IconBtn>
              <View style={s.platforms}>
                {(["youtube", "instagram", "facebook"] as const).map((p) =>
                  item[p] ? <StatusChip key={p} status={item[p]!} /> : null,
                )}
                {item.fully_done ? (
                  <View style={s.doneRow}>
                    <Activity size={11} color={t.ok} />
                    <Text style={s.doneText}>published</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Reveal>
            <Panel style={s.empty}>
              <Text style={s.emptyTitle}>Nothing queued yet</Text>
              <Text style={s.emptyHint}>The worker fills the feed from your TikTok profiles.</Text>
            </Panel>
          </Reveal>
        }
        ListFooterComponent={
          <View style={s.failNote}>
            {overview?.failed ? (
              <View style={s.failRow}>
                <XCircle size={13} color={t.err} />
                <Text style={s.failText}>{overview.failed} failed upload(s) — retry from the dashboard</Text>
              </View>
            ) : null}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: t.bg },
  appBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.m,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.s },
  wordmark: { color: t.text, fontSize: 20, fontWeight: "800", letterSpacing: -0.5 },
  appBarRight: { flexDirection: "row", alignItems: "center", gap: spacing.l },
  liveWrap: { flexDirection: "row", alignItems: "center", gap: 2 },
  liveText: { fontSize: 11, fontWeight: "700" },
  statsStrip: {
    flexDirection: "row",
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.m,
    gap: spacing.s,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.border,
  },
  statCell: { flex: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 20, fontWeight: "800", letterSpacing: -0.5 },
  stories: {
    flexDirection: "row",
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.l,
    gap: spacing.l,
  },
  storyItem: { alignItems: "center", width: 64 },
  storyName: { color: t.muted, fontSize: 10, marginTop: 6 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.l,
    paddingTop: spacing.s,
    paddingBottom: spacing.s,
  },
  seeAll: { color: t.accent, fontSize: 12, fontWeight: "700" },
  post: { paddingBottom: spacing.s, marginBottom: spacing.xs },
  postHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.s,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.s,
  },
  postTitle: { color: t.text, fontSize: 13.5, fontWeight: "700" },
  postMeta: { color: t.muted, fontSize: 11 },
  thumb: { height: 220, alignItems: "center", justifyContent: "center" },
  thumbPlay: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  thumbDuration: {
    position: "absolute",
    right: 10,
    bottom: 10,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  thumbDurationText: { color: t.text, fontSize: 11, fontWeight: "700" },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.l, paddingHorizontal: spacing.l, paddingVertical: spacing.s },
  platforms: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: "auto", flexWrap: "wrap" },
  doneRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  doneText: { color: t.ok, fontSize: 10, fontWeight: "700" },
  failNote: { padding: spacing.l },
  failRow: { flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center" },
  failText: { color: t.err, fontSize: 11 },
  empty: { alignItems: "center", paddingVertical: spacing.xl, marginHorizontal: spacing.l },
  emptyTitle: { color: t.text, fontSize: 14, fontWeight: "700" },
  emptyHint: { color: t.muted, fontSize: 12, marginTop: 4 },
});
