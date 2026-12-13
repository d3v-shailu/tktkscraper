import Constants from "expo-constants";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ArrowLeft, ExternalLink, KeyRound, LogOut, Mail, ShieldCheck } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassCard, SectionHead } from "@/components/glass";
import { InlineError, InlineNotice, PrimaryButton } from "@/components/forms";
import { Badge, Label } from "@/components/ui";
import { sendPasswordReset } from "@/lib/account";
import { getSessionEmail, signOut } from "@/lib/api";
import { webRoutes } from "@/lib/config";
import { isLiveMode } from "@/lib/supabase";
import { radius, spacing, useTheme, type Palette } from "@/lib/theme";

export default function AccountScreen() {
  const t = useTheme().palette;
  const s = useStyles(t);
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    getSessionEmail().then(setEmail).catch(() => setEmail(null));
  }, []);

  const reset = useCallback(async () => {
    if (!email) {
      setError("No session email available. Sign in again.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await sendPasswordReset(email);
      setNotice("Reset link sent to " + email + ". Open it to set a new password.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [email]);

  async function doSignOut() {
    await signOut();
    router.replace("/login");
  }

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} style={s.back} hitSlop={10} accessibilityLabel="Go back">
          <ArrowLeft size={18} color={t.text} />
        </Pressable>
        <Text style={s.headerTitle}>Profile & security</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <GlassCard padding={16}>
          <View style={s.identity}>
            <View style={[s.avatar, { backgroundColor: `${t.accent}1F`, borderColor: `${t.accent}3D` }]}>
              <Text style={s.avatarText}>{(email ?? "?").slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.email} numberOfLines={1}>
                {email ?? "Not signed in"}
              </Text>
              <Text style={s.meta}>Email + password · session in SecureStore</Text>
            </View>
            <Badge tone={isLiveMode ? "ok" : "warn"}>{isLiveMode ? "Live" : "Demo"}</Badge>
          </View>
        </GlassCard>

        <SectionHead title="Sign-in" />
        <GlassCard padding={16}>
          <Label>Email address</Label>
          <View style={s.readonlyRow}>
            <Mail size={15} color={t.muted} />
            <Text style={s.readonlyValue}>{email ?? "—"}</Text>
          </View>
          <Text style={s.hint}>
            Your login lives in your own Supabase project. Changing the address happens from the
            dashboard's account settings.
          </Text>
          <View style={{ height: spacing.m }} />
          <PrimaryButton
            label="Send password reset link"
            tone="quiet"
            onPress={reset}
            busy={busy}
            icon={<KeyRound size={15} color={t.text} />}
          />
          <View style={{ height: spacing.s }} />
          <InlineError message={error} />
          <InlineNotice message={notice} />
        </GlassCard>

        <SectionHead title="Security" />
        <GlassCard padding={16}>
          <View style={{ gap: spacing.m }}>
            <Text style={s.bullet}>
              • Sessions use short-lived JWTs refreshed automatically and stored in the encrypted
              device keystore.
            </Text>
            <Text style={s.bullet}>
              • Every query is scoped by row-level security to your user id — the app never holds a
              service-role key.
            </Text>
            <Text style={s.bullet}>
              • Platform credentials and OAuth tokens stay server-side in your Supabase project.
            </Text>
          </View>
          <View style={{ height: spacing.m }} />
          <PrimaryButton
            label="Open dashboard account"
            tone="quiet"
            onPress={() => WebBrowser.openBrowserAsync(webRoutes.settings).catch(() => {})}
            icon={<ExternalLink size={15} color={t.text} />}
          />
        </GlassCard>

        <SectionHead title="About" />
        <GlassCard padding={16}>
          <View style={s.aboutRow}>
            <ShieldCheck size={15} color={t.ok} />
            <Text style={s.bullet}>Bring-your-own-credentials — no shared infrastructure.</Text>
          </View>
          <View style={[s.aboutRow, { marginTop: 8 }]}>
            <Text style={s.version}>
              ReelFlow {Constants.expoConfig?.version ?? "1.0.0"} · build{" "}
              {Constants.expoConfig?.android?.versionCode ?? "dev"}
            </Text>
          </View>
        </GlassCard>

        <Pressable onPress={doSignOut} style={s.signOut} accessibilityRole="button">
          <LogOut size={15} color={t.err} />
          <Text style={s.signOutText}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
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
    headerTitle: { color: t.text, fontSize: 15, fontWeight: "700" },
    content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.s },
    identity: { flexDirection: "row", alignItems: "center", gap: spacing.m },
    avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    avatarText: { color: t.accent, fontSize: 18, fontWeight: "800" },
    email: { color: t.text, fontSize: 14.5, fontWeight: "700" },
    meta: { color: t.muted, fontSize: 11.5, marginTop: 2 },
    readonlyRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.s,
      marginTop: 6,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface2,
      borderRadius: radius.s,
      paddingHorizontal: spacing.m,
      height: 46,
    },
    readonlyValue: { color: t.text, fontSize: 13.5 },
    hint: { color: t.muted, fontSize: 12, lineHeight: 18, marginTop: spacing.s },
    bullet: { color: t.muted, fontSize: 12.5, lineHeight: 19, flex: 1 },
    aboutRow: { flexDirection: "row", alignItems: "center", gap: spacing.s },
    version: { color: t.faint, fontSize: 11.5 },
    signOut: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 48,
      borderRadius: radius.s,
      borderWidth: 1,
      borderColor: `${t.err}40`,
      backgroundColor: `${t.err}0D`,
      marginTop: spacing.m,
    },
    signOutText: { color: t.err, fontSize: 13.5, fontWeight: "700" },
  });
