import { useRouter } from "expo-router";
import { Eye, EyeOff, Mail, MoveLeft } from "lucide-react-native";
import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { GlassCard } from "@/components/glass";
import { InlineError, InlineNotice, PrimaryButton } from "@/components/forms";
import { Logo, PulseDot, Reveal } from "@/components/ui";
import { sendPasswordReset } from "@/lib/account";
import { signIn, signUp } from "@/lib/api";
import { isLiveMode } from "@/lib/supabase";
import { font, radius, spacing, TAGLINE, useTheme, type Palette } from "@/lib/theme";

type Mode = "signin" | "signup" | "reset";

export default function LoginScreen() {
  const { palette: t } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
  }

  async function submit() {
    setError("");
    setNotice("");
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Enter the email address you signed up with.");
      return;
    }
    if (mode !== "reset" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "reset") {
        await sendPasswordReset(cleanEmail);
        setNotice("Reset link sent. Open it on your phone or laptop to set a new password.");
        return;
      }
      if (mode === "signup") {
        const { needsConfirm } = await signUp(cleanEmail, password);
        if (needsConfirm) {
          setNotice("Check your inbox to confirm the address, then sign in.");
          return;
        }
      } else {
        await signIn(cleanEmail, password);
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
      <LinearGradient
        colors={[`${t.accent}1F`, `${t.accent3}0A`, "transparent"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 0.75 }}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Reveal delay={0} style={s.brandRow}>
            <Logo size={52} />
            <View style={{ flex: 1 }}>
              <Text style={s.brandName}>VELTRIX</Text>
              <Text style={s.tagline}>{TAGLINE}</Text>
            </View>
          </Reveal>

          <Reveal delay={80}>
            <GlassCard style={s.card} padding={18}>
              {mode === "reset" ? (
                <>
                  <Pressable onPress={() => switchMode("signin")} style={s.back} hitSlop={8}>
                    <MoveLeft size={15} color={t.muted} />
                    <Text style={s.backText}>Back to sign in</Text>
                  </Pressable>
                  <Text style={s.cardTitle}>Reset password</Text>
                  <Text style={s.cardHint}>
                    We email you a secure link. Your worker and queue keep running meanwhile.
                  </Text>
                </>
              ) : (
                <View style={s.modeRow}>
                  {(["signin", "signup"] as const).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => switchMode(m)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: mode === m }}
                      style={s.modeBtnWrap}
                    >
                      <Text style={[s.modeBtn, mode === m && s.modeBtnActive]}>
                        {m === "signin" ? "Sign in" : "Create account"}
                      </Text>
                      {mode === m ? (
                        <Animated.View entering={FadeIn.duration(200)} style={s.modeUnderline} />
                      ) : (
                        <View style={s.modeUnderlinePlaceholder} />
                      )}
                    </Pressable>
                  ))}
                </View>
              )}

              <View style={s.form}>
                <View style={s.field}>
                  <Mail size={16} color={t.muted} />
                  <TextInput
                    style={s.input}
                    placeholder="you@example.com"
                    placeholderTextColor={t.faint}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    autoComplete="email"
                    accessibilityLabel="Email address"
                    value={email}
                    onChangeText={setEmail}
                    returnKeyType="next"
                  />
                </View>

                {mode !== "reset" ? (
                  <View style={s.field}>
                    <Pressable
                      onPress={() => setShowPw((v) => !v)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={showPw ? "Hide password" : "Show password"}
                    >
                      {showPw ? (
                        <EyeOff size={16} color={t.muted} />
                      ) : (
                        <Eye size={16} color={t.muted} />
                      )}
                    </Pressable>
                    <TextInput
                      style={s.input}
                      placeholder="Password"
                      placeholderTextColor={t.faint}
                      secureTextEntry={!showPw}
                      autoComplete={mode === "signin" ? "password" : "new-password"}
                      accessibilityLabel="Password"
                      value={password}
                      onChangeText={setPassword}
                      onSubmitEditing={submit}
                      returnKeyType="go"
                    />
                  </View>
                ) : null}

                <InlineError message={error} />
                <InlineNotice message={notice} />

                <PrimaryButton
                  label={mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
                  onPress={submit}
                  busy={busy}
                />

                {mode === "signin" ? (
                  <Pressable onPress={() => switchMode("reset")} hitSlop={6} style={s.forgot}>
                    <Text style={s.forgotText}>Forgot password?</Text>
                  </Pressable>
                ) : null}
              </View>
            </GlassCard>
          </Reveal>

          <Reveal delay={220} style={s.footerBox}>
            <View style={s.modeBadgeRow}>
              <PulseDot color={isLiveMode ? t.ok : t.warn} size={6} />
              <Text style={s.modeText}>
                {isLiveMode
                  ? "Connected to your Supabase project"
                  : "Demo mode — sample data, changes disabled"}
              </Text>
            </View>
            <Text style={s.legal}>
              Your credentials, videos and API keys stay in your own project.
            </Text>
          </Reveal>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    scroll: {
      flexGrow: 1,
      justifyContent: "center",
      padding: spacing.xl,
      gap: spacing.xl,
    },
    brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.l },
    brandName: { color: t.text, fontSize: 28, fontWeight: "700", letterSpacing: -0.8 , fontFamily: font.regular },
    tagline: { color: t.muted, fontSize: 13, marginTop: 2 , fontFamily: font.regular },
    card: { gap: spacing.l },
    cardTitle: { color: t.text, fontSize: 18, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.3 },
    cardHint: { color: t.muted, fontSize: 13, lineHeight: 19 , fontFamily: font.regular },
    back: { flexDirection: "row", alignItems: "center", gap: 6 },
    backText: { color: t.muted, fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
    modeRow: { flexDirection: "row", gap: spacing.xl },
    modeBtnWrap: { alignItems: "center", paddingBottom: 2 },
    modeBtn: { color: t.muted, fontSize: 15, fontWeight: "600", fontFamily: font.semiBold, paddingBottom: 6 },
    modeBtnActive: { color: t.text },
    modeUnderline: {
      height: 2,
      borderRadius: 2,
      backgroundColor: t.accent,
      alignSelf: "stretch",
    },
    modeUnderlinePlaceholder: { height: 2 },
    form: { gap: spacing.m },
    field: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.m,
      backgroundColor: t.surface,
      borderColor: t.border,
      borderWidth: 1,
      borderRadius: radius.s,
      paddingHorizontal: spacing.l,
      height: 52,
    },
    input: { flex: 1, color: t.text, fontSize: 15, paddingVertical: 0 , fontFamily: font.regular },
    forgot: { alignSelf: "center", paddingVertical: 4 },
    forgotText: { color: t.muted, fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
    footerBox: { alignItems: "center", gap: spacing.s },
    modeBadgeRow: { flexDirection: "row", alignItems: "center", gap: spacing.s },
    modeText: { color: t.muted, fontSize: 12 , fontFamily: font.regular },
    legal: { color: t.faint, fontSize: 11, textAlign: "center", maxWidth: 300 , fontFamily: font.regular },
  });
