import { useFocusEffect, useRouter } from "expo-router";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronRight, RefreshCw, Search, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GlassCard } from "@/components/glass";
import { CompactHeader, HeaderIcon } from "@/components/hero";
import { InlineError } from "@/components/forms";
import { EmptyState, Reveal, Skeleton, StatusChip } from "@/components/ui";
import {
  FILTERS,
  PAGE_SIZE,
  isFailed,
  listVideos,
  type QueueFilter,
  type QueueVideo,
} from "@/lib/queue";
import { font, radius, spacing, useTheme, type Palette } from "@/lib/theme";

const PLATFORM_LABEL: Record<string, string> = {
  youtube: "YT",
  instagram: "IG",
  facebook: "FB",
  tiktok: "TT",
};

const EMPTY_COPY: Record<QueueFilter, { title: string; hint: string }> = {
  all: { title: "No videos yet", hint: "The worker fills this queue after the first scrape runs." },
  waiting: { title: "Nothing waiting", hint: "Every video in the queue has been published already." },
  published: { title: "Nothing published yet", hint: "Published videos appear here once a platform accepts them." },
  failed: { title: "No failures", hint: "Uploads that fail on a platform show up here with the reason." },
};

export default function QueueScreen() {
  const { palette: t } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();

  const [items, setItems] = useState<QueueVideo[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const requestId = useRef(0);

  // Debounce typing so each keystroke does not hit the network.
  useEffect(() => {
    const timer = setTimeout(() => setApplied(query.trim()), 320);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(
    async (mode: "reset" | "more") => {
      const ticket = ++requestId.current;
      const from = mode === "reset" ? 0 : items?.length ?? 0;
      try {
        setError("");
        const rows = await listVideos({
          filter,
          search: applied,
          from,
          to: from + PAGE_SIZE - 1,
        });
        if (ticket !== requestId.current) return;
        setHasMore(rows.length === PAGE_SIZE);
        setItems((prev) => (mode === "reset" || !prev ? rows : [...prev, ...rows]));
      } catch (err) {
        if (ticket !== requestId.current) return;
        setError(err instanceof Error ? err.message : String(err));
        if (mode === "reset") setItems([]);
      }
    },
    [applied, filter, items?.length],
  );

  useEffect(() => {
    setItems(null);
    setHasMore(true);
    void load("reset");
  }, [filter, applied]); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      if (items) void load("reset");
    }, [load, items !== null]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  const refresh = async () => {
    setRefreshing(true);
    await load("reset");
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore || !items?.length) return;
    setLoadingMore(true);
    await load("more");
    setLoadingMore(false);
  };

  const published = (items ?? []).filter((i) => i.fully_done).length;

  return (
    <View style={s.safe}>
      <CompactHeader
        title="Content library"
        subtitle={
          items
            ? `${published} published · ${items.length} loaded`
            : "Loading your pipeline"
        }
        actions={
          <HeaderIcon label="Refresh content" onPress={refresh}>
            <RefreshCw size={15} color={t.text} />
          </HeaderIcon>
        }
      />

      <View style={s.searchWrap}>
        <View style={s.search}>
          <Search size={15} color={t.muted} />
          <TextInput
            style={s.searchInput}
            placeholder="Search captions"
            placeholderTextColor={t.faint}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            accessibilityLabel="Search queue"
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} hitSlop={8} accessibilityLabel="Clear search">
              <X size={14} color={t.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={s.filterRow}>
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <Pressable
              key={f.id}
              onPress={() => setFilter(f.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                s.chip,
                {
                  backgroundColor: active ? t.accent : t.surface,
                  borderColor: active ? t.accent : t.border,
                },
              ]}
            >
              <Text style={[s.chipText, { color: active ? "#FFFFFF" : t.muted }]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <View style={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.s }}>
          <InlineError message={error} />
        </View>
      ) : null}

      {items === null ? (
        <View style={s.list}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={s.skeletonCard}>
              <Skeleton width={48} height={60} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="80%" height={13} />
                <Skeleton width="45%" height={11} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={t.accent}
              colors={[t.accent]}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={loadMore}
          ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
          ListEmptyComponent={
            error ? undefined : (
              <EmptyState title={EMPTY_COPY[filter].title} hint={EMPTY_COPY[filter].hint} />
            )
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: spacing.l, alignItems: "center" }}>
                <ActivityIndicator color={t.accent} />
              </View>
            ) : items.length > 0 && !hasMore ? (
              <Text style={s.footer}>End of queue</Text>
            ) : undefined
          }
          renderItem={({ item, index }) => (
            <Reveal delay={Math.min(index, 6) * 24}>
              <Pressable
                onPress={() => router.push(`/video/${item.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.title ?? "untitled video"}`}
                style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
              >
                <GlassCard padding={12} style={s.card}>
                  <View style={s.thumbWrap}>
                    {item.thumbnail_url ? (
                      <Image
                        source={{ uri: item.thumbnail_url }}
                        style={s.thumb}
                        contentFit="cover"
                        transition={140}
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <View style={[s.thumb, s.thumbEmpty]}>
                        <LinearGradient
                          colors={[`${t.accent}2E`, `${t.accent3}14`]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={StyleSheet.absoluteFill}
                        />
                        <Text style={s.thumbRank}>#{item.queue_rank}</Text>
                      </View>
                    )}
                  </View>

                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={s.title} numberOfLines={2}>
                      {item.title || "Untitled video"}
                    </Text>
                    <View style={s.chipRow}>
                      {(["youtube", "instagram", "facebook", "tiktok"] as const).map((p) => {
                        const status = item[p];
                        if (!status) return null;
                        return (
                          <View key={p} style={s.platformChip}>
                            <Text style={s.platformKey}>{PLATFORM_LABEL[p]}</Text>
                            <StatusChip status={status} />
                          </View>
                        );
                      })}
                      {isFailed(item) ? <Text style={s.failedNote}>needs attention</Text> : null}
                    </View>
                  </View>

                  <ChevronRight size={16} color={t.faint} />
                </GlassCard>
              </Pressable>
            </Reveal>
          )}
        />
      )}
    </View>
  );
}

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    searchWrap: { paddingHorizontal: spacing.l, paddingBottom: spacing.s, paddingTop: spacing.m },
    search: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.s,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 10,
      paddingHorizontal: spacing.m,
      height: 42,
    },
    searchInput: { flex: 1, color: t.text, fontSize: 14, paddingVertical: 0 , fontFamily: font.regular },
    filterRow: {
      flexDirection: "row",
      gap: spacing.s,
      paddingHorizontal: spacing.l,
      paddingBottom: spacing.s,
    },
    chip: {
      paddingHorizontal: 13,
      height: 34,
      borderRadius: 17,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    chipText: { fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
    list: { paddingHorizontal: spacing.l, paddingBottom: 92, paddingTop: 2 },
    card: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    thumbWrap: { width: 48, height: 60, borderRadius: radius.s, overflow: "hidden" },
    thumb: { width: "100%", height: "100%", backgroundColor: t.surface2 },
    thumbEmpty: { alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: t.border },
    thumbRankBadge: { fontSize: 10.5, fontWeight: "700", color: t.accent , fontFamily: font.regular },
    thumbRank: { color: t.faint, fontSize: 11, fontWeight: "700", fontFamily: font.bold },
    title: { color: t.text, fontSize: 14, fontWeight: "600", fontFamily: font.semiBold, lineHeight: 19 },
    chipRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
    platformChip: { flexDirection: "row", alignItems: "center", gap: 4 },
    platformKey: { color: t.faint, fontSize: 9, fontWeight: "700", letterSpacing: 0.6 , fontFamily: font.regular },
    failedNote: { color: t.err, fontSize: 10.5, fontWeight: "600", fontFamily: font.semiBold },
    skeletonCard: {
      flexDirection: "row",
      gap: spacing.m,
      alignItems: "center",
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: radius.m,
      padding: 12,
      marginBottom: spacing.s,
    },
    footer: { color: t.faint, fontSize: 11.5, textAlign: "center", paddingVertical: spacing.l , fontFamily: font.regular },
  });
