import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { ExternalLink, Save, Share2, Trash2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GlassCard, SectionHead } from "@/components/glass";
import { Field, InlineError, InlineNotice, PrimaryButton, TextField } from "@/components/forms";
import { DetailHero } from "@/components/hero";
import { ConfirmDialog, GlassSheet } from "@/components/sheet";
import { Label, StatusChip } from "@/components/ui";
import { deleteVideo, getVideo, saveCaption, type VideoDetail } from "@/lib/queue";
import { isLiveMode } from "@/lib/supabase";
import { font, radius, spacing, useTheme, type Palette } from "@/lib/theme";

const PLATFORM_NAME: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
};

export default function VideoScreen() {
  const { palette: t } = useTheme();
  const s = useStyles(t);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [video, setVideo] = useState<VideoDetail | null>(null);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setError("");
      const row = await getVideo(id);
      setVideo(row);
      setTitle(row.title ?? "");
      setDescription(row.description ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty =
    video != null && ((video.title ?? "") !== title || (video.description ?? "") !== description);

  async function save() {
    if (!id) return;
    setBusy(true);
    setSaveError("");
    setNotice("");
    try {
      await saveCaption(id, title, description);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setNotice("Caption saved. The worker uses it for the next upload.");
      await load();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!id) return;
    setConfirming(false);
    setBusy(true);
    try {
      await deleteVideo(id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      router.back();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  async function shareLink() {
    if (!video?.video_url) return;
    await Share.share({ message: video.video_url }).catch(() => {});
  }

  if (error) {
    return (
      <View style={s.safe}>
        <DetailHero title="Video" onBack={() => router.back()} />
        <View style={{ padding: spacing.xl }}>
          <InlineError message={error} />
          <View style={{ height: spacing.m }} />
          <PrimaryButton label="Try again" tone="quiet" onPress={() => void load()} />
        </View>
      </View>
    );
  }

  if (!video) {
    return (
      <View style={s.safe}>
        <DetailHero title="Video" onBack={() => router.back()} />
        <View style={s.loading}>
          <ActivityIndicator color={t.accent} />
        </View>
      </View>
    );
  }

  return (
    <View style={s.safe}>
      <DetailHero
        title={`Queue rank #${video.queue_rank}`}
        subtitle={`Queued ${new Date(video.created_at).toLocaleDateString()}`}
        onBack={() => router.back()}
        right={
          video.thumbnail_url ? undefined : (
            <Text style={{ color: "rgba(255,255,255,0.75)", fontSize: 11 , fontFamily: font.regular }}>no cover</Text>
          )
        }
      />

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <GlassCard padding={12} style={s.preview}>
          <View style={s.thumb}>
            {video.thumbnail_url ? (
              <Image
                source={{ uri: video.thumbnail_url }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={160}
                cachePolicy="memory-disk"
              />
            ) : (
              <View style={s.thumbPlaceholder}>
                <Text style={s.thumbPlaceholderText}>No cover image yet</Text>
              </View>
            )}
          </View>
          <View style={s.previewMeta}>
            <Label>Queued {new Date(video.created_at).toLocaleDateString()}</Label>
            <View style={s.inlineRow}>
              <Pressable onPress={shareLink} style={s.ghostBtn} accessibilityRole="button">
                <Share2 size={13} color={t.text} />
                <Text style={s.ghostText}>Share source</Text>
              </Pressable>
              {video.video_url ? (
                <Pressable
                  onPress={() => setSheetOpen(true)}
                  style={s.ghostBtn}
                  accessibilityRole="button"
                >
                  <ExternalLink size={13} color={t.text} />
                  <Text style={s.ghostText}>Details</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </GlassCard>

        <SectionHead title="Platform status" />
        <GlassCard padding={14}>
          <View style={{ gap: spacing.m }}>
            {video.platforms.map((p) => (
              <View key={p.platform} style={s.platformRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.platformName}>{PLATFORM_NAME[p.platform] ?? p.platform}</Text>
                  {p.last_error ? (
                    <Text style={s.platformError} numberOfLines={2}>
                      {p.last_error}
                    </Text>
                  ) : p.uploaded_at ? (
                    <Text style={s.platformMeta}>
                      {new Date(p.uploaded_at).toLocaleString()}
                    </Text>
                  ) : (
                    <Text style={s.platformMeta}>attempts: {p.attempts}</Text>
                  )}
                </View>
                <StatusChip status={p.status} />
              </View>
            ))}
          </View>
          {video.platforms.some((p) => p.status === "failed") ? (
            <Text style={s.retryHint}>
              Retrying a failed upload needs the service role — open the web dashboard to retry.
            </Text>
          ) : null}
        </GlassCard>

        <SectionHead title="Caption" />
        <GlassCard padding={14}>
          <View style={{ gap: spacing.m }}>
            <Field label="Title" hint="Empty title lets the AI writer generate one.">
              <TextField
                value={title}
                onChangeText={(v) => {
                  setTitle(v);
                  setNotice("");
                  setSaveError("");
                }}
                placeholder="Untitled video"
                maxLength={200}
                accessibilityLabel="Video title"
              />
            </Field>
            <Field
              label="Description"
              hint={`${description.length} characters · hashtags kept as typed`}
            >
              <TextField
                value={description}
                onChangeText={(v) => {
                  setDescription(v);
                  setNotice("");
                  setSaveError("");
                }}
                placeholder="Description used on every connected platform"
                multiline
                numberOfLines={6}
                style={s.multiline}
                accessibilityLabel="Video description"
              />
            </Field>
            <InlineError message={saveError} />
            <InlineNotice message={notice} />
            <PrimaryButton
              label={dirty ? "Save caption" : "Saved"}
              onPress={save}
              busy={busy}
              disabled={!dirty}
              icon={<Save size={15} color="#FFFFFF" />}
            />
          </View>
        </GlassCard>

        <SectionHead title="Danger zone" />
        <GlassCard padding={14}>
          <Text style={s.dangerText}>
            Deleting removes this video from the queue and its platform rows. Uploads already
            published on a platform are not taken down.
          </Text>
          <View style={{ height: spacing.m }} />
          <PrimaryButton
            label="Delete video"
            tone="danger"
            onPress={() => setConfirming(true)}
            icon={<Trash2 size={15} color="#FFFFFF" />}
            disabled={busy}
          />
        </GlassCard>

        {!isLiveMode ? (
          <Text style={s.demoNote}>
            Demo mode is read-only — connect your Supabase project to edit captions.
          </Text>
        ) : null}
      </ScrollView>

      <ConfirmDialog
        open={confirming}
        title="Delete this video?"
        message="It is removed from the queue and its platform status rows. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />

      <GlassSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Source video"
        subtitle="Original file the worker downloads before uploading."
      >
        <Text style={s.sheetUrl} selectable>
          {video.video_url ?? "—"}
        </Text>
        <PrimaryButton label="Close" tone="quiet" onPress={() => setSheetOpen(false)} />
      </GlassSheet>
    </View>
  );
}

const useStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    loading: { flex: 1, alignItems: "center", justifyContent: "center" },
    content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.s, paddingTop: spacing.l },
    preview: { flexDirection: "row", gap: spacing.m, alignItems: "center" },
    thumb: {
      width: 84,
      height: 106,
      borderRadius: radius.s,
      overflow: "hidden",
      backgroundColor: t.surface2,
    },
    thumbPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", padding: 6 },
    thumbPlaceholderText: { color: t.faint, fontSize: 10.5, textAlign: "center" , fontFamily: font.regular },
    previewMeta: { flex: 1, gap: spacing.s },
    inlineRow: { flexDirection: "row", gap: spacing.s, flexWrap: "wrap" },
    ghostBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      height: 32,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
    },
    ghostText: { color: t.text, fontSize: 11.5, fontWeight: "600", fontFamily: font.semiBold },
    platformRow: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    platformName: { color: t.text, fontSize: 13.5, fontWeight: "600", fontFamily: font.semiBold },
    platformMeta: { color: t.faint, fontSize: 11, marginTop: 2 , fontFamily: font.regular },
    platformError: { color: t.err, fontSize: 11, marginTop: 2, lineHeight: 15 , fontFamily: font.regular },
    retryHint: { color: t.muted, fontSize: 11.5, lineHeight: 17, marginTop: spacing.m , fontFamily: font.regular },
    multiline: { minHeight: 120, textAlignVertical: "top", paddingTop: 12 },
    dangerText: { color: t.muted, fontSize: 12.5, lineHeight: 18 , fontFamily: font.regular },
    demoNote: { color: t.warn, fontSize: 11.5, textAlign: "center", marginTop: spacing.m , fontFamily: font.regular },
    sheetUrl: { color: t.muted, fontSize: 12, lineHeight: 18 , fontFamily: font.regular },
  });
