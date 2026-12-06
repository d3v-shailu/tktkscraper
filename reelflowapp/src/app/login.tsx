import { useRouter } from "expo-router";
import { Eye, EyeOff, Mail } from "lucide-react-native";
import { useState, useMemo } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { PulseDot, PressableScale, Reveal, StatusChip } from "@/components/ui";
import { signIn, signUp } from "@/lib/api";
import { isLiveMode } from "@/lib/supabase";
import { useTheme, spacing, TAGLINE, type Palette } from "@/lib/theme";
import { Logo } from "@/components/ui";

export default function LoginScreen() {
  const { palette: t } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit() {
    setError("");
    setNotice("");
    if (!email.trim() || password.length < 6) {
      setError("Enter an email and a password of at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { needsConfirm } = await signUp(email.trim(), password);
        if (needsConfirm) {
          setNotice("Check your inbox: confirm your email, then sign in.");
          return;
        }
      } else {
        await signIn(email.trim(), password);
      }
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          {/* brand */}
          <Reveal delay={0} style={s.brandRow}>
            <Logo size={56} />
            <View style={{ flex: 1 }}>
              <Text style={s.brandName}>ReelFlow</Text>
              <Text style={s.tagline}>{TAGLINE}</Text>
            </View>
          </Reveal>

          <Reveal delay={120} style={s.modeRow}>
            {(["signin", "signup"] as const).map((m) => (
              <Pressable key={m} onPress={() => { setMode(m); setError(""); setNotice(""); }} style={s.modeBtnWrap}>
                <Text style={[s.modeBtn, mode === m && s.modeBtnActive]}>
                  {m === "signin" ? "Sign in" : "Create account"}
                </Text>
                {mode === m ? <Animated.View entering={FadeInDown.duration(250)} style={s.modeUnderline} /> : null}
              </Pressable>
            ))}
          </Reveal>

          <Reveal delay={200} style={s.form}>
            <View style={s.field}>
              <Mail size={16} color={t.muted} />
              <TextInput
                style={s.input}
                placeholder="you@example.com"
                placeholderTextColor={`${t.muted}88`}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
              />
            </View>
            <View style={s.field}>
              <Pressable onPress={() => setShowPw((s) => !s)} hitSlop={8}>
                {showPw ? <EyeOff size={16} color={t.muted} /> : <Eye size={16} color={t.muted} />}
              </Pressable>
              <TextInput
                style={s.input}
                placeholder="Password"
                placeholderTextColor={`${t.muted}88`}
                secureTextEntry={!showPw}
                autoComplete={mode === "signin" ? "password" : "new-password"}
                value={password}
                onChangeText={setPassword}
              />
            </View>

            {error ? <Text style={s.error}>{error}</Text> : null}
            {notice ? <Text style={s.notice}>{notice}</Text> : null}

            <PressableScale onPress={submit} disabled={busy} style={s.submit}>
              {busy ? (
                <ActivityIndicator color="#0D0D0F" />
              ) : (
                <Text style={s.submitText}>{mode === "signin" ? "Sign in" : "Create account"}</Text>
              )}
            </PressableScale>
          </Reveal>

          <Reveal delay={320} style={s.footerBox}>
            <View style={s.modeBadgeRow}>
              <PulseDot color={isLiveMode ? t.ok : t.warn} size={6} />
              <Text style={s.modeText}>{isLiveMode ? "Connected to your Supabase" : "Demo mode — sample data"}</Text>
            </View>
            <View style={s.chipRow}>
              <StatusChip status="queued" />
              <StatusChip status="uploading" />
              <StatusChip status="uploaded" />
            </View>
          </Reveal>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: t.bg },
  scroll: { flexGrow: 1, justifyContent: "center", padding: spacing.xl, gap: spacing.xl },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.l },
  brandName: { color: t.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.8 },
  tagline: { color: t.muted, fontSize: 13, marginTop: 2 },
  modeRow: { flexDirection: "row", gap: spacing.xl },
  modeBtnWrap: { alignItems: "center" },
  modeBtn: { color: t.muted, fontSize: 15, fontWeight: "600", paddingBottom: 6 },
  modeBtnActive: { color: t.text },
  modeUnderline: { height: 2, borderRadius: 2, backgroundColor: t.accent, alignSelf: "stretch", width: "100%" },
  form: { gap: spacing.m },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.m,
    backgroundColor: t.surface,
    borderColor: t.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: spacing.l,
    height: 52,
  },
  input: { flex: 1, color: t.text, fontSize: 15 },
  error: { color: t.err, fontSize: 12, lineHeight: 18 },
  notice: { color: t.ok, fontSize: 12, lineHeight: 18 },
  submit: {
    backgroundColor: t.accent,
    borderRadius: 12,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.s,
    shadowColor: t.accent,
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  submitText: { color: "#0D0D0F", fontSize: 15, fontWeight: "700" },
  footerBox: { alignItems: "center", gap: spacing.m },
  modeBadgeRow: { flexDirection: "row", alignItems: "center", gap: spacing.s },
  modeText: { color: t.muted, fontSize: 12 },
  chipRow: { flexDirection: "row", gap: spacing.s },
});
