import { useFocusEffect } from "expo-router";
import { ExternalLink, Search, XCircle } from "lucide-react-native";
import { useCallback, useState, useMemo } from "react";
import { FlatList, Linking, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassCard, SectionHead } from "@/components/glass";
import { Avatar, EmptyState, IconBtn, Label, Reveal, Skeleton, StatusChip } from "@/components/ui";
import { getQueue, type QueueItem } from "@/lib/api";
import { useTheme, spacing, type Palette } from "@/lib/theme";

const PLATFORM_ORDER = ["youtube", "instagram", "facebook", "tiktok"] as const;

const PLATFORM_LABEL: Record<string, string> = {
  youtube: "YT",
  instagram: "IG",
  facebook: "FB",
  tiktok: "TT",
};

export default function QueueScreen() {
  const { palette: t } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      setItems(await getQueue());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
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

  const filtered = (items ?? []).filter((i) =>
    query.trim() ? (i.title ?? "").toLowerCase().includes(query.trim().toLowerCase()) : true,
  );
  const doneCount = filtered.filter((i) => i.fully_done).length;

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.header}>
        <Text style={s.screenTitle}>Queue</Text>
        <Label>{items ? `${doneCount}/${filtered.length} published` : "…"}</Label>
      </View>
      <View style={s.searchWrap}>
        <View style={s.search}>
          <Search size={15} color={t.muted} />
          <TextInput
            style={s.searchInput}
            placeholder="Search the queue"
            placeholderTextColor={`${t.muted}77`}
            value={query}
            onChangeText={setQuery}
          />
        </View>
      </View>

      {error ? (
        <GlassCard padding={14} style={s.errorBox}>
          <View style={s.failRow}>
            <XCircle size={14} color={t.err} />
            <Text style={s.errorText}>{error}</Text>
          </View>
        </GlassCard>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.id}
          contentContainerStyle={s.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} />}
          renderItem={({ item, index }) => (
            <Reveal delay={Math.min(index * 30, 240)} style={s.item}>
              <GlassCard padding={14}>
                <View style={s.row}>
                  <Avatar name={item.title || "RF"} size={40} ring={false} />
                  <View style={s.rowBody}>
                    <Text numberOfLines={2} style={s.title}>{item.title || "(untitled)"}</Text>
                    <View style={s.chips}>
                      {PLATFORM_ORDER.map((p) =>
                        item[p] ? (
                          <View key={p} style={s.chipPair}>
                            <Text style={s.chipPlatform}>{PLATFORM_LABEL[p]}</Text>
                            <StatusChip status={item[p]!} />
                          </View>
                        ) : null,
                      )}
                    </View>
                    <Text style={s.meta}>rank {item.queue_rank}</Text>
                  </View>
                  {item.video_url ? (
                    <IconBtn onPress={() => Linking.openURL(item.video_url!).catch(() => {})} hitSlop={8}>
                      <ExternalLink size={16} color={t.muted} />
                    </IconBtn>
                  ) : null}
                </View>
              </GlassCard>
            </Reveal>
          )}
          ListEmptyComponent={
            items === null ? (
              <View style={s.item}>
                {[0, 1, 2].map((i) => (
                  <GlassCard key={i} padding={14} style={{ marginBottom: 10 }}>
                    <View style={s.row}>
                      <Skeleton width={40} height={40} style={{ borderRadius: 20 }} />
                      <View style={s.rowBody}>
                        <Skeleton height={13} />
                        <Skeleton height={10} style={{ marginTop: 8, width: "55%" }} />
                      </View>
                    </View>
                  </GlassCard>
                ))}
              </View>
            ) : (
              <EmptyState
                title={query ? "No matches" : "Queue is empty"}
                hint={query ? "Try a different search." : "The worker fills this from your TikTok profiles."}
              />
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      paddingHorizontal: spacing.l,
      paddingTop: spacing.m,
    },
    screenTitle: { color: t.text, fontSize: 26, fontWeight: "700", letterSpacing: -0.6 },
    searchWrap: { paddingHorizontal: spacing.l, paddingVertical: spacing.s },
    search: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.s,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 14,
      paddingHorizontal: spacing.m,
      height: 42,
    },
    searchInput: { flex: 1, color: t.text, fontSize: 14 },
    content: { paddingBottom: 96 },
    item: { paddingHorizontal: spacing.l, paddingVertical: 5 },
    row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.m },
    rowBody: { flex: 1 },
    title: { color: t.text, fontSize: 13.5, fontWeight: "600", lineHeight: 18 },
    chips: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6, flexWrap: "wrap" },
    chipPair: { flexDirection: "row", alignItems: "center", gap: 4 },
    chipPlatform: { color: t.faint, fontSize: 10, fontWeight: "700" },
    meta: { color: t.faint, fontSize: 10.5, marginTop: 5 },
    errorBox: { margin: spacing.l, borderColor: `${t.err}44` },
    failRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    errorText: { color: t.err, fontSize: 13, flex: 1, lineHeight: 18 },
  });
