import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassCard } from "@/components/glass";
import { InlineError } from "@/components/forms";
import { EmptyState, Skeleton } from "@/components/ui";
import { listLogs, type LogEntry } from "@/lib/account";
import { isLiveMode } from "@/lib/supabase";
import { radius, spacing, useTheme, type Palette } from "@/lib/theme";

const LEVELS: { id: LogEntry["level"] | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "info", label: "Info" },
  { id: "warning", label: "Warnings" },
  { id: "error", label: "Errors" },
];

const PAGE = 30;

const SOURCE_LABEL: Record<string, string> = {
  scraper: "Scraper",
  uploader: "Uploader",
  ai: "AI writer",
  notifier: "Notifier",
  system: "System",
  web: "Dashboard",
};

export default function ActivityScreen() {
  const t = useTheme().palette;
  const s = useStyles(t);
  const [level, setLevel] = useState<LogEntry["level"] | "all">("all");
  const [entries, setEntries] = useState<LogEntry[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(
    async (mode: "reset" | "more", current?: LogEntry[] | null) => {
      const from = mode === "reset" ? 0 : current?.length ?? 0;
      try {
        setError("");
        const rows = await listLogs({ level, from, to: from + PAGE - 1 });
        setHasMore(rows.length === PAGE);
        setEntries((prev) => (mode === "reset" || !prev ? rows : [...prev, ...rows]));
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        if (mode === "reset") setEntries([]);
      }
    },
    [level],
  );

  useEffect(() => {
    setEntries(null);
    setHasMore(true);
    void load("reset");
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load("reset");
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load("reset");
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (!hasMore || loadingMore || !entries?.length) return;
    setLoadingMore(true);
    await load("more", entries);
    setLoadingMore(false);
  };

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.header}>
        <Text style={s.screenTitle}>Activity</Text>
        <Text style={s.headerSub}>Everything the worker and dashboard did</Text>
      </View>

      <View style={s.filterRow}>
        {LEVELS.map((l) => {
          const active = level === l.id;
          return (
            <Pressable
              key={l.id}
              onPress={() => setLevel(l.id)}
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
              <Text style={[s.chipText, { color: active ? "#FFFFFF" : t.muted }]}>{l.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <View style={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.s }}>
          <InlineError message={error} />
        </View>
      ) : null}

      {entries === null ? (
        <View style={s.list}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={s.skeletonRow}>
              <Skeleton width={72} height={11} />
              <Skeleton width="90%" height={13} />
              <Skeleton width="40%" height={10} />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} colors={[t.accent]} />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
          ListEmptyComponent={
            error ? undefined : (
              <EmptyState
                title={isLiveMode ? "Nothing logged yet" : "Demo mode"}
                hint={
                  isLiveMode
                    ? "Scraper, uploader and AI events appear here as the worker runs."
                    : "Connect your Supabase project to see real worker activity."
                }
              />
            )
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: spacing.l, alignItems: "center" }}>
                <ActivityIndicator color={t.accent} />
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <GlassCard padding={12}>
              <View style={s.rowTop}>
                <Text style={[s.source, { color: t.muted }]}>
                  {SOURCE_LABEL[item.source] ?? item.source}
                </Text>
                <Text style={[s.time, { color: t.faint }]}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </View>
              <Text style={[s.message, { color: t.text }]}>{item.message}</Text>
              {item.level !== "info" ? (
                <View
                  style={[
                    s.levelDot,
                    { backgroundColor: item.level === "error" ? t.err : item.level === "warning" ? t.warn : t.faint },
                  ]}
                />
              ) : null}
            </GlassCard>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    header: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.s,
      paddingBottom: spacing.m,
    },
    screenTitle: { color: t.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.8 },
    headerSub: { color: t.muted, fontSize: 12.5, marginTop: 3 },
    filterRow: {
      flexDirection: "row",
      gap: spacing.s,
      paddingHorizontal: spacing.xl,
      paddingBottom: spacing.m,
    },
    chip: {
      paddingHorizontal: 13,
      height: 34,
      borderRadius: 17,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    chipText: { fontSize: 12.5, fontWeight: "600" },
    list: { paddingHorizontal: spacing.xl, paddingBottom: 110 },
    rowTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
    source: { fontSize: 10.5, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
    time: { fontSize: 10.5 },
    message: { fontSize: 13, lineHeight: 18.5 },
    levelDot: { position: "absolute", left: 0, top: 10, bottom: 10, width: 3, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
    skeletonRow: {
      gap: 8,
      padding: 12,
      borderRadius: radius.m,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      marginBottom: spacing.s,
    },
  });
