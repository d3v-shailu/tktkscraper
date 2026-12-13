import { useFocusEffect } from "expo-router";
import { Globe } from "lucide-react-native";
import { useCallback, useState, useMemo } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassCard } from "@/components/glass";
import { Avatar, EmptyState, Label, Reveal, Skeleton } from "@/components/ui";
import { getBrands, toggleBrandPaused, type Brand } from "@/lib/api";
import { formatPostingTimes } from "@/lib/schedule";
import { useTheme, spacing, type Palette } from "@/lib/theme";

const PLATFORM_LABEL: Record<string, string> = { youtube: "YouTube", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" };

export default function BrandsScreen() {
  const { palette: t } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError("");
      setBrands(await getBrands());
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

  async function toggle(brand: Brand) {
    setBusyId(brand.id);
    try {
      const updated = await toggleBrandPaused(brand);
      setBrands((prev) => prev?.map((b) => (b.id === updated.id ? updated : b)) ?? null);
    } catch (err) {
      Alert.alert("Could not update brand", err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.header}>
        <Text style={s.screenTitle}>Brands</Text>
        <Label>{brands ? `${brands.filter((b) => !b.paused).length}/${brands.length} active` : "…"}</Label>
      </View>

      {error ? (
        <GlassCard padding={14} style={s.errorBox}>
          <Text style={s.errorText}>{error}</Text>
        </GlassCard>
      ) : (
        <FlatList
          data={brands ?? []}
          keyExtractor={(b) => b.id}
          contentContainerStyle={s.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} />}
          renderItem={({ item, index }) => (
            <Reveal delay={Math.min(index * 40, 240)} style={s.item}>
              <GlassCard padding={14}>
                <View style={s.row}>
                  <Avatar name={item.name} size={46} />
                  <View style={s.rowBody}>
                    <View style={s.nameRow}>
                      <Text style={s.name}>{item.name}</Text>
                      <View style={[s.stateDot, { backgroundColor: item.paused ? t.warn : t.ok }]} />
                    </View>
                    <Text style={s.meta} numberOfLines={1}>
                      {item.videos_per_day}/day · {item.posting_times.length > 0 ? formatPostingTimes(item.posting_times) : "even spread"}
                    </Text>
                    <Text style={s.platforms} numberOfLines={1}>
                      {item.enabled_platforms.map((p) => PLATFORM_LABEL[p] ?? p).join(" · ")}
                    </Text>
                  </View>
                  <Switch
                    value={!item.paused}
                    onValueChange={() => void toggle(item)}
                    disabled={busyId === item.id}
                    trackColor={{ true: t.accent, false: t.surface2 }}
                    thumbColor={item.paused ? t.faint : "#FFFFFF"}
                    ios_backgroundColor={t.surface2}
                  />
                </View>
                <View style={s.footer}>
                  <Globe size={12} color={t.faint} />
                  <Text style={s.footerText}>
                    {item.timezone} · {item.queue_mode.replace(/_/g, " ")}
                  </Text>
                  <Text style={[s.stateText, { color: item.paused ? t.warn : t.ok }]}>
                    {item.paused ? "paused" : "active"}
                  </Text>
                </View>
              </GlassCard>
            </Reveal>
          )}
          ListEmptyComponent={
            brands === null ? (
              <View style={s.item}>
                {[0, 1].map((i) => (
                  <GlassCard key={i} padding={14} style={{ marginBottom: 10 }}>
                    <View style={s.row}>
                      <Skeleton width={46} height={46} style={{ borderRadius: 23 }} />
                      <View style={s.rowBody}>
                        <Skeleton height={13} />
                        <Skeleton height={10} style={{ marginTop: 8, width: "70%" }} />
                      </View>
                    </View>
                  </GlassCard>
                ))}
              </View>
            ) : (
              <EmptyState
                title="No brands yet"
                hint="Run the onboarding wizard in the web dashboard to create your first brand."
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
      paddingBottom: spacing.s,
    },
    screenTitle: { color: t.text, fontSize: 26, fontWeight: "700", letterSpacing: -0.6 },
    content: { paddingBottom: 96 },
    item: { paddingHorizontal: spacing.l, paddingVertical: 5 },
    row: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    rowBody: { flex: 1 },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    name: { color: t.text, fontSize: 15, fontWeight: "700" },
    stateDot: { width: 7, height: 7, borderRadius: 4 },
    meta: { color: t.muted, fontSize: 11.5, marginTop: 2 },
    platforms: { color: t.accent, fontSize: 11, marginTop: 3, fontWeight: "600" },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.border,
    },
    footerText: { color: t.faint, fontSize: 11, flex: 1 },
    stateText: { fontSize: 10.5, fontWeight: "700" },
    errorBox: { margin: spacing.l, borderColor: `${t.err}44` },
    errorText: { color: t.err, fontSize: 13 },
  });
