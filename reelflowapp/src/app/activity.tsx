import { useFocusEffect, useRouter } from "expo-router";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Info,
  Radio,
  ScrollText,
  Send,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DetailHero } from "@/components/hero";
import { InlineError } from "@/components/forms";
import { GlassSheet } from "@/components/sheet";
import { Skeleton } from "@/components/ui";
import { listLogs, type LogEntry } from "@/lib/account";
import {
  eventDetail,
  eventTechnical,
  eventTitle,
  formatTime,
  groupLabel,
  type LogEntryGroup,
} from "@/lib/logfmt";
import { isLiveMode } from "@/lib/supabase";
import { Share } from "react-native";
import { font, spacing, useTheme, type Palette } from "@/lib/theme";

const LEVELS: { id: LogEntry["level"] | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "info", label: "Info" },
  { id: "warning", label: "Warnings" },
  { id: "error", label: "Errors" },
];

const PAGE = 30;

function sourceIcon(log: LogEntry, color: string) {
  const size = 16;
  switch (log.source) {
    case "ai":
      return <Bot size={size} color={color} />;
    case "uploader":
      return <Send size={size} color={color} />;
    case "scraper":
      return <Radio size={size} color={color} />;
    case "notifier":
      return <Info size={size} color={color} />;
    case "web":
      return <Cpu size={size} color={color} />;
    default:
      return <ScrollText size={size} color={color} />;
  }
}

export default function ActivityScreen() {
  const t = useTheme().palette;
  const s = useStyles(t);
  const router = useRouter();
  const [level, setLevel] = useState<LogEntry["level"] | "all">("all");
  const [entries, setEntries] = useState<LogEntry[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selected, setSelected] = useState<LogEntry | null>(null);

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

  /** Rows with date-group headers folded in. */
  const rows = useMemo(() => {
    const out: ({ kind: "header"; label: string; key: string } | { kind: "event"; log: LogEntry; key: string })[] = [];
    let lastGroup: string | null = null;
    for (const log of entries ?? []) {
      const group = groupLabel(log.created_at);
      if (group !== lastGroup) {
        out.push({ kind: "header", label: group, key: `h-${group}-${log.id}` });
        lastGroup = group;
      }
      out.push({ kind: "event", log, key: `e-${log.id}` });
    }
    return out;
  }, [entries]);

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <DetailHero
        title="Activity"
        subtitle="Monitor your automation events"
        onBack={() => router.back()}
      />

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
        <View style={{ paddingHorizontal: spacing.l, paddingBottom: spacing.s }}>
          <InlineError message={error} />
        </View>
      ) : null}

      {entries === null ? (
        <View style={s.list}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={s.skeletonRow}>
              <Skeleton width={36} height={36} style={{ borderRadius: 18 }} />
              <View style={{ flex: 1, gap: 7 }}>
                <Skeleton width="62%" height={12} />
                <Skeleton width="88%" height={11} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.key}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} colors={[t.accent]} />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            error ? undefined : (
              <View style={s.empty}>
                <Text style={s.emptyTitle}>{isLiveMode ? "Nothing logged yet" : "Demo mode"}</Text>
                <Text style={s.emptyBody}>
                  {isLiveMode
                    ? "Scraper, uploader and AI events appear here as the worker runs."
                    : "Connect your Supabase project to see real worker activity."}
                </Text>
              </View>
            )
          }
          renderItem={({ item }) => {
            if (item.kind === "header") {
              return <Text style={s.groupHeader}>{item.label}</Text>;
            }
            const log = item.log;
            const isError = log.level === "error";
            const tone = isError ? t.err : log.level === "warning" ? t.warn : t.muted;
            return (
              <Pressable
                onPress={() => setSelected(log)}
                accessibilityRole="button"
                accessibilityLabel={`${eventTitle(log)}: ${eventDetail(log)}`}
                style={({ pressed }) => [s.eventRow, { opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={[s.eventIcon, { backgroundColor: `${tone}12` }]}>
                  {sourceIcon(log, tone)}
                </View>
                <View style={s.eventBody}>
                  <Text style={s.eventTitle} numberOfLines={1}>
                    {eventTitle(log)}
                  </Text>
                  <Text style={s.eventDetail} numberOfLines={2}>
                    {eventDetail(log)}
                  </Text>
                </View>
                <Text style={s.eventTime}>{formatTime(log.created_at)}</Text>
              </Pressable>
            );
          }}
        />
      )}

      <GlassSheet
        open={selected != null}
        onClose={() => setSelected(null)}
        title={selected ? eventTitle(selected) : ""}
        subtitle={selected ? `${selected.source} · ${selected.level}` : undefined}
        footer={
          <Pressable
            onPress={() => {
              if (!selected) return;
              Share.share({
                message: `${eventTitle(selected)}\n${eventTechnical(selected)}`,
              }).catch(() => {});
            }}
            style={s.copyBtn}
            accessibilityRole="button"
          >
            <Text style={s.copyText}>Copy technical details</Text>
          </Pressable>
        }
      >
        {selected ? (
          <View style={{ gap: spacing.m }}>
            <View style={s.metaRow}>
              <Text style={s.metaLabel}>Severity</Text>
              <Text style={[s.metaValue, { color: selected.level === "error" ? t.err : selected.level === "warning" ? t.warn : t.ok }]}>
                {selected.level}
              </Text>
            </View>
            <View style={s.metaRow}>
              <Text style={s.metaLabel}>Time</Text>
              <Text style={s.metaValue}>
                {new Date(selected.created_at).toLocaleString()}
              </Text>
            </View>
            <View style={s.metaRow}>
              <Text style={s.metaLabel}>Source</Text>
              <Text style={s.metaValue}>{selected.source}</Text>
            </View>
            <View>
              <Text style={s.metaLabel}>Summary</Text>
              <Text style={s.summary}>{eventDetail(selected)}</Text>
            </View>
            <View>
              <Text style={s.metaLabel}>Technical details</Text>
              <Text style={s.technical}>{eventTechnical(selected)}</Text>
            </View>
            <View style={s.hintRow}>
              <AlertTriangle size={13} color={t.faint} />
              <Text style={s.hint}>
                Tokens and keys are redacted. Full identifiers stay visible for support.
              </Text>
            </View>
          </View>
        ) : null}
      </GlassSheet>
    </SafeAreaView>
  );
}

const useStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    filterRow: {
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: spacing.l,
      paddingVertical: spacing.s,
    },
    chip: {
      paddingHorizontal: 13,
      height: 32,
      borderRadius: 16,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    chipText: { fontSize: 12, fontWeight: "500", fontFamily: font.medium },
    list: { paddingHorizontal: spacing.l, paddingBottom: 32 },
    groupHeader: {
      color: t.faint,
      fontSize: 11,
      fontWeight: "600", fontFamily: font.semiBold,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      marginTop: spacing.s,
      marginBottom: 4,
      marginLeft: 2,
    },
    eventRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 11,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.border,
    },
    eventIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    eventBody: { flex: 1, minWidth: 0 },
    eventTitle: { color: t.text, fontSize: 13.5, fontWeight: "600", fontFamily: font.semiBold, lineHeight: 19 },
    eventDetail: { color: t.muted, fontSize: 12, lineHeight: 17, marginTop: 2 , fontFamily: font.regular },
    eventTime: { color: t.faint, fontSize: 11, paddingTop: 2 , fontFamily: font.regular },
    skeletonRow: {
      flexDirection: "row",
      gap: 11,
      alignItems: "center",
      paddingVertical: 10,
    },
    empty: { paddingVertical: 48, alignItems: "center", gap: 6 },
    emptyTitle: { color: t.text, fontSize: 15, fontWeight: "600", fontFamily: font.semiBold },
    emptyBody: { color: t.muted, fontSize: 12.5, textAlign: "center", lineHeight: 18, maxWidth: 280 , fontFamily: font.regular },
    metaRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
    },
    metaLabel: { color: t.faint, fontSize: 11, fontWeight: "600", fontFamily: font.semiBold, letterSpacing: 0.6, textTransform: "uppercase" },
    metaValue: { color: t.text, fontSize: 13, fontWeight: "500", fontFamily: font.medium, textAlign: "right" },
    summary: { color: t.text, fontSize: 13, lineHeight: 19, marginTop: 4 , fontFamily: font.regular },
    technical: {
      color: t.muted,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 6,
      backgroundColor: t.surface2,
      borderRadius: 10,
      padding: 10,
    },
    hintRow: { flexDirection: "row", gap: 6, alignItems: "center" },
    hint: { color: t.faint, fontSize: 11, flex: 1, lineHeight: 16 , fontFamily: font.regular },
    copyBtn: {
      alignItems: "center",
      justifyContent: "center",
      height: 46,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface2,
    },
    copyText: { color: t.text, fontSize: 13.5, fontWeight: "600", fontFamily: font.semiBold },
  });
