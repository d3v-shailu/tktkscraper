import { useFocusEffect } from "expo-router";
import { ExternalLink, Search, XCircle } from "lucide-react-native";
import { useCallback, useState, useMemo } from "react";
import { FlatList, Linking, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, Divider, IconBtn, Label, Panel, Reveal, StatusChip } from "@/components/ui";
import { getQueue, type QueueItem } from "@/lib/api";
import { useTheme, spacing, type Palette } from "@/lib/theme";

const PLATFORM_ORDER = ["youtube", "instagram", "facebook", "tiktok"] as const;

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

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      {/* search bar (IG explore) */}
      <View style={s.header}>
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
        <Panel style={s.errorBox}>
          <View style={s.failRow}>
            <XCircle size={13} color={t.err} />
            <Text style={s.errorText}>{error}</Text>
          </View>
        </Panel>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.id}
          contentContainerStyle={s.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} />}
          ListHeaderComponent={
            <View style={s.listHead}>
              <Label>{filtered.length} videos</Label>
            </View>
          }
          renderItem={({ item, index }) => (
            <Reveal delay={Math.min(index * 40, 240)}>
              <View style={s.row}>
                <Avatar name={item.title || "RF"} size={44} ring={false} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={s.title}>{item.title || "(untitled)"}</Text>
                  <View style={s.chips}>
                    {PLATFORM_ORDER.map((p) =>
                      item[p] ? <StatusChip key={p} status={item[p]!} /> : null,
                    )}
                    <Text style={s.meta}>· rank {item.queue_rank}</Text>
                  </View>
                </View>
                {item.video_url ? (
                  <IconBtn onPress={() => Linking.openURL(item.video_url!).catch(() => {})}>
                    <ExternalLink size={16} color={t.muted} />
                  </IconBtn>
                ) : null}
              </View>
              <Divider />
            </Reveal>
          )}
          ListEmptyComponent={
            <Reveal>
              <Panel style={s.empty}>
                <Text style={s.emptyTitle}>{query ? "No matches" : "Queue is empty"}</Text>
                <Text style={s.emptyHint}>
                  {query ? "Try a different search." : "The worker fills this from your TikTok profiles."}
                </Text>
              </Panel>
            </Reveal>
          }
        />
      )}
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: t.bg },
  header: { paddingHorizontal: spacing.l, paddingVertical: spacing.s },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.s,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 12,
    paddingHorizontal: spacing.m,
    height: 40,
  },
  searchInput: { flex: 1, color: t.text, fontSize: 14 },
  listHead: { paddingHorizontal: spacing.l, paddingVertical: spacing.s },
  content: { paddingBottom: 40 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.m, paddingHorizontal: spacing.l, paddingVertical: spacing.m },
  title: { color: t.text, fontSize: 14, fontWeight: "600" },
  chips: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4, flexWrap: "wrap" },
  meta: { color: t.muted, fontSize: 10 },
  errorBox: { margin: spacing.l, borderColor: `${t.err}55` },
  failRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  errorText: { color: t.err, fontSize: 13 },
  empty: { alignItems: "center", paddingVertical: spacing.xxl, marginHorizontal: spacing.l },
  emptyTitle: { color: t.text, fontSize: 15, fontWeight: "700" },
  emptyHint: { color: t.muted, fontSize: 12, marginTop: 6, textAlign: "center", lineHeight: 18 },
});
