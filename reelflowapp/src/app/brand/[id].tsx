import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ArrowLeft, Plus, Trash2, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassCard, SectionHead } from "@/components/glass";
import {
  CheckRow,
  Field,
  InlineError,
  InlineNotice,
  PrimaryButton,
  Segmented,
  Stepper,
  TextField,
  ToggleRow,
} from "@/components/forms";
import { ConfirmDialog, GlassSheet } from "@/components/sheet";
import { Badge, Label } from "@/components/ui";
import {
  ALL_PLATFORMS,
  createBrand,
  createProfile,
  deleteBrand,
  deleteProfile,
  getBrand,
  listProfiles,
  normalizeTime,
  setBrandPaused,
  slugify,
  suggestTimes,
  updateBrand,
  updateProfile,
  type BrandProfile,
  type QueueMode,
} from "@/lib/brands";
import { isLiveMode } from "@/lib/supabase";
import { radius, spacing, useTheme, type Palette } from "@/lib/theme";

const PLATFORM_LABEL: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
};

interface Form {
  name: string;
  slug: string;
  timezone: string;
  videos_per_day: number;
  posting_times: string[];
  enabled_platforms: string[];
  queue_mode: QueueMode;
  paused: boolean;
}

const BLANK: Form = {
  name: "",
  slug: "",
  timezone: "Asia/Kolkata",
  videos_per_day: 3,
  posting_times: suggestTimes(3),
  enabled_platforms: ["youtube", "instagram", "facebook"],
  queue_mode: "newest_first",
  paused: false,
};

export default function BrandScreen() {
  const t = useTheme().palette;
  const s = useStyles(t);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === "new" || !id;

  const [form, setForm] = useState<Form>(BLANK);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [brandId, setBrandId] = useState<string | null>(isNew ? null : id ?? null);
  const [profiles, setProfiles] = useState<BrandProfile[]>([]);
  const [newTime, setNewTime] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [profileSheet, setProfileSheet] = useState(false);
  const [handle, setHandle] = useState("");
  const [limit, setLimit] = useState(500);

  const load = useCallback(async () => {
    if (!id || isNew) return;
    try {
      setLoadError("");
      const brand = await getBrand(id);
      setForm({
        name: brand.name,
        slug: brand.slug,
        timezone: brand.timezone,
        videos_per_day: brand.videos_per_day,
        posting_times: brand.posting_times,
        enabled_platforms: brand.enabled_platforms,
        queue_mode: brand.queue_mode === "oldest_first" ? "oldest_first" : "newest_first",
        paused: brand.paused,
      });
      setBrandId(brand.id);
      setProfiles(await listProfiles(brand.id).catch(() => []));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [id, isNew]);

  useEffect(() => {
    void load();
  }, [load]);

  function patch(next: Partial<Form>) {
    setForm((prev) => {
      const merged = { ...prev, ...next };
      if (next.name !== undefined && (isNew || !prev.slug)) merged.slug = slugify(next.name);
      if (next.videos_per_day !== undefined && next.posting_times === undefined) {
        merged.posting_times = suggestTimes(next.videos_per_day);
      }
      return merged;
    });
    setError("");
    setNotice("");
  }

  function togglePlatform(platform: string) {
    const on = form.enabled_platforms.includes(platform);
    const next = on
      ? form.enabled_platforms.filter((p) => p !== platform)
      : [...form.enabled_platforms, platform];
    if (next.length === 0) {
      setError("Keep at least one platform enabled.");
      return;
    }
    patch({ enabled_platforms: next });
  }

  function addTime() {
    const normalized = normalizeTime(newTime);
    if (!normalized) {
      setError("Posting time must look like 08:30.");
      return;
    }
    if (form.posting_times.includes(normalized)) {
      setError("That time is already in the plan.");
      return;
    }
    patch({ posting_times: [...form.posting_times, normalized].sort() });
    setNewTime("");
  }

  function validTimezone(value: string): boolean {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }

  async function save() {
    setError("");
    setNotice("");
    if (!form.name.trim()) {
      setError("Give the brand a name.");
      return;
    }
    if (!validTimezone(form.timezone.trim())) {
      setError("Unknown timezone. Use an IANA name such as Asia/Kolkata or UTC.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: form.name,
        slug: form.slug || slugify(form.name),
        timezone: form.timezone.trim(),
        videos_per_day: form.videos_per_day,
        posting_times: form.posting_times,
        enabled_platforms: form.enabled_platforms,
        queue_mode: form.queue_mode,
      };
      if (brandId) {
        await updateBrand(brandId, payload);
        await setBrandPaused(brandId, form.paused);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setNotice("Brand saved.");
        router.back();
      } else {
        const created = await createBrand(payload);
        setBrandId(created.id);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        router.replace(`/brand/${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeBrand() {
    if (!brandId) return;
    setConfirmDelete(false);
    setBusy(true);
    try {
      await deleteBrand(brandId);
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  async function addProfile() {
    if (!brandId) return;
    setBusy(true);
    try {
      await createProfile({ account_id: brandId, username: handle, video_limit: limit });
      setHandle("");
      setProfileSheet(false);
      setProfiles(await listProfiles(brandId));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleProfile(profile: BrandProfile) {
    const next = !profile.active;
    setProfiles((prev) => prev.map((p) => (p.id === profile.id ? { ...p, active: next } : p)));
    try {
      await updateProfile(profile.id, { active: next });
    } catch (err) {
      setProfiles((prev) => prev.map((p) => (p.id === profile.id ? { ...p, active: !next } : p)));
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function removeProfile(profile: BrandProfile) {
    setProfiles((prev) => prev.filter((p) => p.id !== profile.id));
    try {
      await deleteProfile(profile.id);
    } catch (err) {
      setProfiles(await listProfiles(brandId ?? undefined));
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <Header title="Brand" onBack={() => router.back()} />
        <View style={s.center}>
          <ActivityIndicator color={t.accent} />
        </View>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={s.safe}>
        <Header title="Brand" onBack={() => router.back()} />
        <View style={{ padding: spacing.xl, gap: spacing.m }}>
          <InlineError message={loadError} />
          <PrimaryButton label="Try again" tone="quiet" onPress={() => void load()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <Header title={isNew ? "New brand" : form.name || "Brand"} onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <GlassCard padding={14}>
          <View style={{ gap: spacing.m }}>
            <Field label="Brand name" hint="Shown across the dashboard and the app.">
              <TextField
                value={form.name}
                onChangeText={(v) => patch({ name: v })}
                placeholder="Street Food India"
                maxLength={80}
                accessibilityLabel="Brand name"
              />
            </Field>

            <Field
              label="Slug"
              hint={isNew ? "Used in URLs and exports." : "Saved already — kept stable."}
            >
              <TextField
                value={form.slug}
                onChangeText={(v) => setForm((p) => ({ ...p, slug: slugify(v) }))}
                placeholder="street-food-india"
                autoCapitalize="none"
                autoCorrect={false}
                editable={isNew}
                style={!isNew ? s.readonly : undefined}
                accessibilityLabel="Brand slug"
              />
            </Field>

            <Field label="Timezone" hint="IANA name, e.g. Asia/Kolkata or America/New_York.">
              <TextField
                value={form.timezone}
                onChangeText={(v) => patch({ timezone: v })}
                placeholder="Asia/Kolkata"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Timezone"
              />
            </Field>
          </View>
        </GlassCard>

        <SectionHead title="Publishing plan" />
        <GlassCard padding={14}>
          <View style={{ gap: spacing.m }}>
            <Field label="Videos per day">
              <Stepper
                value={form.videos_per_day}
                onChange={(v) => patch({ videos_per_day: v })}
                min={1}
                max={6}
                suffix="/ day"
              />
            </Field>

            <View style={s.timesHead}>
              <Label>Posting times ({form.timezone})</Label>
              <Pressable
                onPress={() => patch({ posting_times: suggestTimes(form.videos_per_day) })}
                hitSlop={8}
              >
                <Text style={s.link}>Auto-fill</Text>
              </Pressable>
            </View>

            <View style={s.timeChips}>
              {form.posting_times.length === 0 ? (
                <Text style={s.emptyTimes}>No times yet — the worker publishes as soon as a slot frees up.</Text>
              ) : (
                form.posting_times.map((time) => (
                  <View key={time} style={[s.timeChip, { borderColor: t.border, backgroundColor: t.surface }]}>
                    <Text style={s.timeChipText}>{time}</Text>
                    <Pressable
                      onPress={() =>
                        patch({ posting_times: form.posting_times.filter((x) => x !== time) })
                      }
                      hitSlop={6}
                      accessibilityLabel={`Remove ${time}`}
                    >
                      <X size={12} color={t.muted} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>

            <View style={s.addTimeRow}>
              <View style={{ flex: 1 }}>
                <TextField
                  value={newTime}
                  onChangeText={setNewTime}
                  placeholder="08:30"
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                  accessibilityLabel="New posting time"
                  onSubmitEditing={addTime}
                />
              </View>
              <PrimaryButton label="Add" tone="quiet" onPress={addTime} />
            </View>

            {form.posting_times.length !== form.videos_per_day ? (
              <Text style={s.warn}>
                {form.posting_times.length} times set for {form.videos_per_day} videos per day — the
                worker fills the remaining slots on its own schedule.
              </Text>
            ) : null}
          </View>
        </GlassCard>

        <SectionHead title="Platforms" />
        <GlassCard padding={14}>
          <View style={s.platformGrid}>
            {ALL_PLATFORMS.map((p) => (
              <CheckRow
                key={p}
                label={PLATFORM_LABEL[p]}
                checked={form.enabled_platforms.includes(p)}
                onToggle={() => togglePlatform(p)}
              />
            ))}
          </View>
          <View style={{ height: spacing.m }} />
          <Field label="Queue order" hint="Which videos go out first.">
            <Segmented<QueueMode>
              value={form.queue_mode}
              onChange={(v) => patch({ queue_mode: v })}
              options={[
                { id: "newest_first", label: "Newest first" },
                { id: "oldest_first", label: "Oldest first" },
              ]}
            />
          </Field>
          <View style={{ height: spacing.m }} />
          <ToggleRow
            label="Automation paused"
            hint="Paused brands keep queueing videos but publish nothing."
            value={form.paused}
            onChange={(v) => patch({ paused: v })}
          />
        </GlassCard>

        <SectionHead title="TikTok profiles" />
        <GlassCard padding={14}>
          {brandId ? (
            <>
              {profiles.length === 0 ? (
                <Text style={s.emptyTimes}>
                  No profiles yet. Scraping starts after you add at least one TikTok handle.
                </Text>
              ) : (
                <View style={{ gap: spacing.m }}>
                  {profiles.map((profile) => (
                    <View key={profile.id} style={s.profileRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.profileName}>@{profile.username}</Text>
                        <Text style={s.profileMeta}>
                          limit {profile.video_limit} ·{" "}
                          {profile.last_scraped_at
                            ? `scraped ${new Date(profile.last_scraped_at).toLocaleDateString()}`
                            : "never scraped"}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => toggleProfile(profile)}
                        accessibilityRole="switch"
                        accessibilityState={{ checked: profile.active }}
                        hitSlop={6}
                      >
                        <Badge tone={profile.active ? "ok" : "warn"}>
                          {profile.active ? "Active" : "Off"}
                        </Badge>
                      </Pressable>
                      <Pressable
                        onPress={() => removeProfile(profile)}
                        hitSlop={8}
                        accessibilityLabel={`Remove @${profile.username}`}
                      >
                        <Trash2 size={15} color={t.err} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
              <View style={{ height: spacing.m }} />
              <PrimaryButton
                label="Add TikTok profile"
                tone="quiet"
                onPress={() => setProfileSheet(true)}
                icon={<Plus size={15} color={t.text} />}
              />
            </>
          ) : (
            <Text style={s.emptyTimes}>Save the brand first, then add its TikTok profiles.</Text>
          )}
        </GlassCard>

        <InlineError message={error} />
        <InlineNotice message={notice} />

        <PrimaryButton
          label={brandId ? "Save changes" : "Create brand"}
          onPress={save}
          busy={busy}
          disabled={busy}
        />

        {brandId ? (
          <Pressable
            onPress={() => setConfirmDelete(true)}
            style={s.deleteRow}
            accessibilityRole="button"
          >
            <Trash2 size={14} color={t.err} />
            <Text style={s.deleteText}>Delete brand</Text>
          </Pressable>
        ) : null}

        {!isLiveMode ? (
          <Text style={s.warn}>Demo mode — save is disabled until a Supabase project is configured.</Text>
        ) : null}

        <View style={{ height: spacing.xl }} />
      </ScrollView>

      <GlassSheet
        open={profileSheet}
        onClose={() => setProfileSheet(false)}
        title="Add TikTok profile"
        subtitle="Must be a profile you own. The scraper reads it every cycle."
        footer={
          <PrimaryButton label="Add profile" onPress={addProfile} busy={busy} disabled={!handle.trim()} />
        }
      >
        <Field label="Handle" hint="Without the @ — letters, numbers, dots, underscores.">
          <TextField
            value={handle}
            onChangeText={setHandle}
            placeholder="streetfood.india"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="TikTok handle"
          />
        </Field>
        <Field label="Videos per scrape" hint="How deep the scraper reads. 500 is a safe default.">
          <Stepper value={limit} onChange={setLimit} min={1} max={5000} suffix="videos" />
        </Field>
      </GlassSheet>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this brand?"
        message="Its profiles, queued videos and platform status rows are removed too. Published uploads stay online. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={removeBrand}
        onCancel={() => setConfirmDelete(false)}
      />
    </SafeAreaView>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  const t = useTheme().palette;
  const s = useStyles(t);
  return (
    <View style={s.header}>
      <Pressable onPress={onBack} style={s.back} hitSlop={10} accessibilityLabel="Go back">
        <ArrowLeft size={18} color={t.text} />
      </Pressable>
      <Text style={s.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={{ width: 38 }} />
    </View>
  );
}

const useStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: spacing.l,
      paddingVertical: spacing.s,
    },
    back: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
    },
    headerTitle: { color: t.text, fontSize: 15, fontWeight: "700", letterSpacing: -0.2 },
    content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.s },
    readonly: { color: t.muted },
    timesHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    link: { color: t.accent, fontSize: 12, fontWeight: "700" },
    timeChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    timeChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderRadius: 14,
      paddingHorizontal: 10,
      height: 32,
    },
    timeChipText: { color: t.text, fontSize: 12.5, fontWeight: "600" },
    emptyTimes: { color: t.muted, fontSize: 12.5, lineHeight: 18 },
    addTimeRow: { flexDirection: "row", alignItems: "center", gap: spacing.s },
    warn: { color: t.warn, fontSize: 11.5, lineHeight: 17 },
    platformGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.s },
    profileRow: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    profileName: { color: t.text, fontSize: 13.5, fontWeight: "600" },
    profileMeta: { color: t.faint, fontSize: 11, marginTop: 2 },
    deleteRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: spacing.m,
      marginTop: spacing.s,
      borderRadius: radius.s,
      borderWidth: 1,
      borderColor: `${t.err}44`,
      backgroundColor: `${t.err}0F`,
    },
    deleteText: { color: t.err, fontSize: 13, fontWeight: "700" },
  });
