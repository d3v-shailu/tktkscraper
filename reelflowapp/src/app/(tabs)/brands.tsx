import { useFocusEffect } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { useCallback, useState, useMemo } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, Divider, Label, Panel, Reveal } from "@/components/ui";
import { getBrands, toggleBrandPaused, type Brand } from "@/lib/api";
import { formatPostingTimes } from "@/lib/schedule";
import { useTheme, spacing, type Palette } from "@/lib/theme";

/** Facebook-style flat list: avatars, separators, trailing controls. */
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
        <Label>{brands ? `${brands.length} total` : "…"}</Label>
      </View>
      {error ? (
        <Panel style={s.errorBox}>
          <Text style={s.errorText}>{error}</Text>
        </Panel>
      ) : (
        <FlatList
          data={brands ?? []}
          keyExtractor={(b) => b.id}
          contentContainerStyle={s.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} />}
          renderItem={({ item, index }) => (
            <Reveal delay={Math.min(index * 50, 250)}>
              <View style={s.row}>
                <Avatar name={item.name} size={50} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{item.name}</Text>
                  <Text style={s.meta} numberOfLines={1}>
                    {item.videos_per_day}/day · {item.posting_times.length > 0 ? formatPostingTimes(item.posting_times) : "even spread"} · {item.timezone}
                  </Text>
                  <Text style={s.platforms}>{item.enabled_platforms.join(" · ")}</Text>
                </View>
                <View style={s.trailing}>
                  <Switch
                    value={!item.paused}
                    onValueChange={() => void toggle(item)}
                    disabled={busyId === item.id}
                    trackColor={{ true: t.accent, false: t.surface2 }}
                    thumbColor={item.paused ? t.muted : "#0D0D0F"}
                    ios_backgroundColor={t.surface2}
                  />
                  <Text style={[s.stateText, { color: item.paused ? t.warn : t.ok }]}>
                    {item.paused ? "paused" : "active"}
                  </Text>
                </View>
              </View>
              <Divider />
              <View style={s.subRow}>
                <Text style={s.subText}>queue order: {item.queue_mode.replace(/_/g, " ")}</Text>
                <ChevronRight size={14} color={t.muted} />
              </View>
              <Divider />
            </Reveal>
          )}
          ListEmptyComponent={
            <Reveal>
              <Panel style={s.empty}>
                <Text style={s.emptyTitle}>No brands yet</Text>
                <Text style={s.emptyHint}>Run the onboarding wizard in the web dashboard to create your first brand.</Text>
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
  header: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: spacing.l, paddingTop: spacing.m, paddingBottom: spacing.s },
  screenTitle: { color: t.text, fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  content: { paddingBottom: 40 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.m, paddingHorizontal: spacing.l, paddingVertical: spacing.m },
  name: { color: t.text, fontSize: 15, fontWeight: "700" },
  meta: { color: t.muted, fontSize: 12, marginTop: 2 },
  platforms: { color: t.accent2, fontSize: 11, marginTop: 2 },
  trailing: { alignItems: "flex-end", gap: 2 },
  stateText: { fontSize: 10, fontWeight: "700" },
  subRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.l, paddingVertical: spacing.s, paddingLeft: spacing.l + 50 + 12 },
  subText: { color: t.muted, fontSize: 12 },
  errorBox: { margin: spacing.l, borderColor: `${t.err}55` },
  errorText: { color: t.err, fontSize: 13 },
  empty: { alignItems: "center", paddingVertical: spacing.xxl, marginHorizontal: spacing.l },
  emptyTitle: { color: t.text, fontSize: 15, fontWeight: "700" },
  emptyHint: { color: t.muted, fontSize: 12, marginTop: 6, textAlign: "center", lineHeight: 18 },
});
