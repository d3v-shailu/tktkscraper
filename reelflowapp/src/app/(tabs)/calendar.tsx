import { useFocusEffect } from "expo-router";
import { CalendarDays, CheckCircle2, Circle } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassCard } from "@/components/glass";
import { InlineError } from "@/components/forms";
import { Label, Skeleton } from "@/components/ui";
import { getPublishingHistory, type DayBucket } from "@/lib/calendar";
import { font, spacing, useTheme, type Palette } from "@/lib/theme";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleString(undefined, {
    month: "long",
    year: "numeric",
  });
}

/** Six-week grid (Monday first) for the given month. */
function buildGrid(year: number, month: number): (number | null)[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= days; d += 1) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export default function CalendarScreen() {
  const t = useTheme().palette;
  const s = useMemo(() => makeStyles(t), [t]);
  const today = new Date();

  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState<number | null>(today.getDate());
  const [buckets, setBuckets] = useState<DayBucket[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      setBuckets(await getPublishingHistory(120));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBuckets([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const byDay = useMemo(() => {
    const map = new Map<string, DayBucket>();
    for (const b of buckets ?? []) {
      map.set(b.day, b);
      for (const day of b.dayKeys ?? []) map.set(day, b);
    }
    return map;
  }, [buckets]);

  const key = (day: number) =>
    `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const grid = buildGrid(cursor.year, cursor.month);
  const selectedBucket = selected ? byDay.get(key(selected)) : undefined;
  const monthTotal = (buckets ?? [])
    .filter((b) => b.day.startsWith(`${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`))
    .reduce((sum, b) => sum + b.published, 0);

  const shift = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
    setSelected(null);
  };

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.header}>
        <View>
          <Text style={s.title}>Calendar</Text>
          <Text style={s.subtitle}>
            {buckets ? `${monthTotal} published in ${monthLabel(cursor.year, cursor.month)}` : "Loading history"}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            setCursor({ year: today.getFullYear(), month: today.getMonth() });
            setSelected(today.getDate());
          }}
          style={s.todayBtn}
          accessibilityRole="button"
          accessibilityLabel="Jump to today"
        >
          <CalendarDays size={14} color={t.accent} />
          <Text style={s.todayText}>Today</Text>
        </Pressable>
      </View>

      {error ? (
        <View style={{ paddingHorizontal: spacing.l, paddingBottom: spacing.s }}>
          <InlineError message={error} />
        </View>
      ) : null}

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <GlassCard padding={14}>
          <View style={s.monthRow}>
            <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityLabel="Previous month">
              <Text style={s.monthArrow}>‹</Text>
            </Pressable>
            <Text style={s.monthLabel}>{monthLabel(cursor.year, cursor.month)}</Text>
            <Pressable onPress={() => shift(1)} hitSlop={10} accessibilityLabel="Next month">
              <Text style={s.monthArrow}>›</Text>
            </Pressable>
          </View>

          <View style={s.weekRow}>
            {WEEKDAYS.map((d, i) => (
              <Text key={`${d}-${i}`} style={s.weekday}>
                {d}
              </Text>
            ))}
          </View>

          <View style={s.grid}>
            {grid.map((day, i) => {
              if (day === null) return <View key={`e${i}`} style={s.cell} />;
              const bucket = byDay.get(key(day));
              const isToday =
                day === today.getDate() &&
                cursor.month === today.getMonth() &&
                cursor.year === today.getFullYear();
              const active = selected === day;
              return (
                <Pressable
                  key={`d${day}`}
                  onPress={() => setSelected(day)}
                  accessibilityRole="button"
                  accessibilityLabel={`${day} ${monthLabel(cursor.year, cursor.month)}${bucket ? `, ${bucket.published} published` : ""}`}
                  style={[
                    s.cell,
                    active && { backgroundColor: t.accent, borderRadius: 10 },
                    !active && isToday && { borderColor: t.accent, borderWidth: 1, borderRadius: 10 },
                  ]}
                >
                  <Text
                    style={[
                      s.dayText,
                      { color: active ? "#FFFFFF" : isToday ? t.accent : t.text },
                    ]}
                  >
                    {day}
                  </Text>
                  {bucket?.published ? (
                    <View
                      style={[
                        s.dot,
                        { backgroundColor: active ? "#FFFFFF" : t.ok },
                      ]}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        <Label>Selected day</Label>
        <GlassCard padding={14}>
          {buckets === null ? (
            <View style={{ gap: 8 }}>
              <Skeleton height={13} />
              <Skeleton height={11} width="55%" />
            </View>
          ) : selectedBucket ? (
            <View style={{ gap: spacing.s }}>
              <View style={s.row}>
                <CheckCircle2 size={15} color={t.ok} />
                <Text style={s.rowTitle}>
                  {selectedBucket.published} upload{selectedBucket.published === 1 ? "" : "s"} published
                </Text>
              </View>
              {selectedBucket.failed ? (
                <View style={s.row}>
                  <Circle size={13} color={t.err} />
                  <Text style={[s.rowTitle, { color: t.err }]}>
                    {selectedBucket.failed} failed
                  </Text>
                </View>
              ) : null}
              <Text style={s.rowMeta}>
                {Object.entries(selectedBucket.platforms ?? {})
                  .map(([p, n]) => `${p} ${n}`)
                  .join(" · ") || "—"}
              </Text>
            </View>
          ) : (
            <Text style={s.empty}>
              Nothing published on this day. Future slots are driven by each brand's posting
              times — the worker publishes as soon as a slot opens.
            </Text>
          )}
        </GlassCard>

        <Label>Recent publishing days</Label>
        <GlassCard padding={6}>
          {(buckets ?? []).slice(0, 8).map((b) => (
            <View key={b.day} style={s.listRow}>
              <Text style={s.listDay}>{b.day}</Text>
              <Text style={s.listMeta}>{b.published} published</Text>
            </View>
          ))}
          {buckets?.length === 0 ? (
            <Text style={[s.empty, { padding: spacing.m }]}>No publishing history yet.</Text>
          ) : null}
        </GlassCard>

        <View style={{ height: 108 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      paddingHorizontal: spacing.l,
      paddingTop: spacing.s,
      paddingBottom: spacing.m,
    },
    title: { color: t.text, fontSize: 24, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.4 },
    subtitle: { color: t.muted, fontSize: 12.5, marginTop: 2 , fontFamily: font.regular },
    todayBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      paddingHorizontal: 11,
      height: 32,
      borderRadius: 16,
    },
    todayText: { color: t.accent, fontSize: 11.5, fontWeight: "600", fontFamily: font.semiBold },
    content: { paddingHorizontal: spacing.l, gap: spacing.s },
    monthRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: spacing.s,
    },
    monthArrow: { color: t.muted, fontSize: 20, paddingHorizontal: 10 , fontFamily: font.regular },
    monthLabel: { color: t.text, fontSize: 14, fontWeight: "600", fontFamily: font.semiBold },
    weekRow: { flexDirection: "row", marginBottom: 4 },
    weekday: { flex: 1, textAlign: "center", color: t.faint, fontSize: 10.5, fontWeight: "600", fontFamily: font.semiBold },
    grid: { flexDirection: "row", flexWrap: "wrap" },
    cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: "center", justifyContent: "center" },
    dayText: { fontSize: 12.5, fontWeight: "500", fontFamily: font.medium },
    dot: { width: 4, height: 4, borderRadius: 2, marginTop: 3 },
    row: { flexDirection: "row", alignItems: "center", gap: 8 },
    rowTitle: { color: t.text, fontSize: 13, fontWeight: "600", fontFamily: font.semiBold },
    rowMeta: { color: t.muted, fontSize: 11.5, textTransform: "capitalize" , fontFamily: font.regular },
    empty: { color: t.muted, fontSize: 12.5, lineHeight: 18 , fontFamily: font.regular },
    listRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 9,
      paddingHorizontal: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.border,
    },
    listDay: { color: t.text, fontSize: 12.5, fontWeight: "500", fontFamily: font.medium },
    listMeta: { color: t.muted, fontSize: 11.5 , fontFamily: font.regular },
  });
