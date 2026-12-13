import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ChevronRight, Plus } from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassCard } from "@/components/glass";
import { InlineError } from "@/components/forms";
import { Avatar, Badge, EmptyState, Label, Reveal, Skeleton } from "@/components/ui";
import { listBrands, setBrandPaused, type Brand } from "@/lib/brands";
import { formatPostingTimes } from "@/lib/schedule";
import { radius, spacing, useTheme, type Palette } from "@/lib/theme";

export default function BrandsScreen() {
  const { palette: t } = useTheme();
  const s = useStyles(t);
  const router = useRouter();

  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      setBrands(await listBrands());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBrands([]);
    }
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

  async function toggle(brand: Brand) {
    Haptics.selectionAsync().catch(() => {});
    const next = !brand.paused;
    setBrands((prev) => prev?.map((b) => (b.id === brand.id ? { ...b, paused: next } : b)) ?? prev);
    try {
      await setBrandPaused(brand.id, next);
    } catch (err) {
      setBrands((prev) => prev?.map((b) => (b.id === brand.id ? { ...b, paused: !next } : b)) ?? prev);
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const active = (brands ?? []).filter((b) => !b.paused).length;

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.header}>
        <View>
          <Text style={s.screenTitle}>Brands</Text>
          <Text style={s.headerSub}>
            {brands ? `${active} active · ${brands.length - active} paused` : "Loading brands"}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/brand/new")}
          accessibilityRole="button"
          accessibilityLabel="Create brand"
          style={s.addBtn}
        >
          <Plus size={17} color="#FFFFFF" strokeWidth={2.6} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.accent} colors={[t.accent]} />
        }
      >
        {error ? <InlineError message={error} /> : null}

        {brands === null ? (
          [0, 1, 2].map((i) => (
            <View key={i} style={s.skeleton}>
              <Skeleton width={44} height={44} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="60%" height={13} />
                <Skeleton width="35%" height={11} />
              </View>
            </View>
          ))
        ) : brands.length === 0 ? (
          <EmptyState
            title="No brands yet"
            hint="A brand groups TikTok profiles with its own posting plan and platforms."
          />
        ) : (
          brands.map((brand, index) => (
            <Reveal key={brand.id} delay={Math.min(index, 6) * 30}>
              <Pressable
                onPress={() => router.push(`/brand/${brand.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${brand.name}`}
                style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
              >
                <GlassCard padding={14} style={s.card}>
                  <View style={s.cardTop}>
                    <Avatar name={brand.name} size={42} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={s.name} numberOfLines={1}>
                        {brand.name}
                      </Text>
                      <Text style={s.meta}>
                        {brand.videos_per_day}/day · {formatPostingTimes(brand.posting_times) || "no times set"}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => toggle(brand)}
                      hitSlop={8}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: !brand.paused }}
                      accessibilityLabel={`${brand.paused ? "Resume" : "Pause"} ${brand.name}`}
                    >
                      <View
                        style={[
                          s.pill,
                          {
                            backgroundColor: brand.paused ? `${t.warn}18` : `${t.ok}18`,
                            borderColor: brand.paused ? `${t.warn}55` : `${t.ok}55`,
                          },
                        ]}
                      >
                        <Text style={[s.pillText, { color: brand.paused ? t.warn : t.ok }]}>
                          {brand.paused ? "Paused" : "Live"}
                        </Text>
                      </View>
                    </Pressable>
                    <ChevronRight size={16} color={t.faint} />
                  </View>

                  <View style={s.cardBottom}>
                    <View style={s.platformRow}>
                      {brand.enabled_platforms.map((p) => (
                        <Badge key={p} tone="neutral">
                          {p === "youtube" ? "YT" : p === "instagram" ? "IG" : p === "facebook" ? "FB" : "TT"}
                        </Badge>
                      ))}
                    </View>
                    <Label>{brand.timezone}</Label>
                  </View>
                </GlassCard>
              </Pressable>
            </Reveal>
          ))
        )}

        <View style={{ height: 110 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.s,
      paddingBottom: spacing.l,
    },
    screenTitle: { color: t.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.8 },
    headerSub: { color: t.muted, fontSize: 12.5, marginTop: 3 },
    addBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: t.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    content: { paddingHorizontal: spacing.xl, gap: spacing.s },
    card: { gap: spacing.m },
    cardTop: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    name: { color: t.text, fontSize: 15, fontWeight: "700", letterSpacing: -0.2 },
    meta: { color: t.muted, fontSize: 11.5 },
    pill: { paddingHorizontal: 9, height: 24, borderRadius: 12, borderWidth: 1, justifyContent: "center" },
    pillText: { fontSize: 10.5, fontWeight: "700", letterSpacing: 0.3 },
    cardBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    platformRow: { flexDirection: "row", gap: 6 },
    skeleton: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.m,
      padding: 14,
      borderRadius: radius.m,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
    },
  });
