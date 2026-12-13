import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ExternalLink, RefreshCw } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GlassCard, SectionHead } from "@/components/glass";
import { InlineError, PrimaryButton } from "@/components/forms";
import { Badge, EmptyState, Label } from "@/components/ui";
import { DetailHero, HeroAction } from "@/components/hero";
import { getConnections, type Connection } from "@/lib/account";
import { webRoutes } from "@/lib/config";
import { isLiveMode } from "@/lib/supabase";
import { font, radius, spacing, useTheme, type Palette } from "@/lib/theme";

const KIND_LABEL: Record<string, string> = {
  apify: "Apify",
  openrouter: "OpenRouter",
  nvidia: "NVIDIA NIM",
  groq: "Groq",
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  telegram: "Telegram",
};

const STATUS_TONE: Record<string, "ok" | "warn" | "err" | "neutral"> = {
  connected: "ok",
  error: "err",
  expired: "warn",
  revoked: "err",
};

export default function ConnectionsScreen() {
  const t = useTheme().palette;
  const s = useStyles(t);
  const router = useRouter();
  const [rows, setRows] = useState<Connection[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      setRows(await getConnections());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setRows([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reload = async () => {
    setBusy(true);
    await load();
    setBusy(false);
  };

  const broken = (rows ?? []).filter((r) => r.status !== "connected");

  return (
    <View style={s.safe}>
      <DetailHero
        title="Connections"
        subtitle={rows ? `${rows.length} configured · ${broken.length} need attention` : "Reading connection health"}
        onBack={() => router.back()}
        right={
          <HeroAction label="Refresh connections" onPress={reload}>
            {busy ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <RefreshCw size={15} color="#FFFFFF" />
            )}
          </HeroAction>
        }
      />

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Text style={s.intro}>
          Platform accounts and API keys are stored encrypted in your own Supabase project. The app
          shows their health; adding or rotating credentials happens on the dashboard, where the
          service role lives.
        </Text>

        {error ? <InlineError message={error} /> : null}

        {rows === null ? (
          <GlassCard padding={16}>
            <ActivityIndicator color={t.accent} />
          </GlassCard>
        ) : rows.length === 0 ? (
          <EmptyState
            title={isLiveMode ? "Nothing connected" : "Demo mode"}
            hint={
              isLiveMode
                ? "Add your Apify token, an AI provider and at least one publishing account on the dashboard."
                : "Connect your Supabase project to read real connection health."
            }
          />
        ) : (
          <>
            <SectionHead title={`${rows.length} connection${rows.length === 1 ? "" : "s"}`} />
            <GlassCard padding={14}>
              <View style={{ gap: spacing.m }}>
                {rows.map((row) => (
                  <View key={row.id} style={s.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.kind}>{KIND_LABEL[row.kind] ?? row.kind}</Text>
                      <Text style={s.meta} numberOfLines={1}>
                        {row.label || row.status_message || "—"}
                      </Text>
                      {row.last_checked_at ? (
                        <Text style={s.faint}>
                          checked {new Date(row.last_checked_at).toLocaleString()}
                        </Text>
                      ) : null}
                    </View>
                    <Badge tone={STATUS_TONE[row.status] ?? "neutral"}>{row.status}</Badge>
                  </View>
                ))}
              </View>
            </GlassCard>

            {broken.length > 0 ? (
              <Label color={t.warn}>{broken.length} need attention</Label>
            ) : null}
          </>
        )}

        <PrimaryButton
          label="Manage keys on the dashboard"
          tone="quiet"
          onPress={() => WebBrowser.openBrowserAsync(webRoutes.connections).catch(() => {})}
          icon={<ExternalLink size={15} color={t.text} />}
        />
        <Text style={s.footnote}>
          Opens {webRoutes.connections.replace(/^https?:\/\//, "")} in your browser.
        </Text>
      </ScrollView>
    </View>
  );
}

const useStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.m, paddingTop: spacing.l },
    intro: { color: t.muted, fontSize: 12.5, lineHeight: 19 , fontFamily: font.regular },
    row: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    kind: { color: t.text, fontSize: 13.5, fontWeight: "700", fontFamily: font.bold },
    meta: { color: t.muted, fontSize: 11.5, marginTop: 2 , fontFamily: font.regular },
    faint: { color: t.faint, fontSize: 10.5, marginTop: 2 , fontFamily: font.regular },
    footnote: { color: t.faint, fontSize: 11, textAlign: "center" , fontFamily: font.regular },
  });
