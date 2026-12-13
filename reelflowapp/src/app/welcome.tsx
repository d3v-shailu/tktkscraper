import Constants from "expo-constants";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  ArrowRight,
  Bot,
  Camera,
  MonitorPlay,
  CalendarDays,
  ChevronDown,
  Film,
  Globe,
  ListChecks,
  LogIn,
  Moon,
  Radio,
  Send,
  Sparkles,
  Sun,
  Cpu,
} from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Surface } from "@/components/glass";
import { PrimaryButton } from "@/components/forms";
import { getSessionEmail } from "@/lib/api";
import { webRoutes } from "@/lib/config";
import { font, spacing, useTheme, type Palette } from "@/lib/theme";

const FEATURES = [
  {
    n: "01",
    title: "Intelligent content collection",
    body: "Collects the videos you already own from your TikTok profiles on the interval you set.",
    icon: Film,
  },
  {
    n: "02",
    title: "AI-powered metadata",
    body: "Titles, descriptions and hashtags are written by your own OpenRouter or NVIDIA model.",
    icon: Sparkles,
  },
  {
    n: "03",
    title: "Smart scheduling",
    body: "Each brand publishes on its own posting times, timezone and daily limit.",
    icon: CalendarDays,
  },
  {
    n: "04",
    title: "Multi-platform publishing",
    body: "One queue, four destinations — YouTube, Instagram, Facebook and TikTok.",
    icon: Send,
  },
  {
    n: "05",
    title: "Automation control",
    body: "Run the pipeline on demand, watch the worker heartbeat and read every event.",
    icon: ListChecks,
  },
  {
    n: "06",
    title: "Analytics & insights",
    body: "Real publishing history, success rate and per-platform outcomes — no invented numbers.",
    icon: Radio,
  },
];

const STEPS = [
  "Connect your TikTok sources.",
  "Configure your brand — schedule, platforms, queue order.",
  "Generate metadata with your AI provider.",
  "Review the publishing queue.",
  "Publish and monitor from the calendar.",
];

export default function WelcomeScreen() {
  const { palette: t, mode, setMode } = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollViewInstance | null>(null);
  const [featuresY, setFeaturesY] = useState(0);

  const [email, setEmail] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useMemo(() => {
    getSessionEmail()
      .then(setEmail)
      .catch(() => setEmail(null))
      .finally(() => setChecked(true));
    return null;
  }, []);

  const authenticated = Boolean(email);

  const go = (href: string) => router.push(href as never);

  const scrollToFeatures = () => {
    scroller.current?.scrollTo({ y: Math.max(featuresY - 8, 0), animated: true });
  };

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      {/* ------------------------------------------------------ nav bar --- */}
      <View style={s.nav}>
        <Image source={require("../../assets/images/veltrix-logo.png")} style={s.navLogo} resizeMode="contain" />
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => setMode(mode === "atlas" ? "eclipse" : "atlas")}
          style={s.navBtn}
          accessibilityRole="button"
          accessibilityLabel="Switch theme"
        >
          {mode === "atlas" ? <Moon size={15} color={t.text} /> : <Sun size={15} color={t.text} />}
        </Pressable>
        {authenticated ? (
          <Pressable onPress={() => go("/account")} accessibilityLabel="Open profile">
            <View style={s.avatar}>
              <Text style={s.avatarText}>{(email ?? "V").slice(0, 1).toUpperCase()}</Text>
            </View>
          </Pressable>
        ) : null}
      </View>

      <ScrollView ref={scroller} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* --------------------------------------------------------- hero -- */}
        <View style={s.hero}>
          <Text style={s.eyebrow}>INTELLIGENT CONTENT AUTOMATION</Text>
          <Text style={s.headline}>Your content.{"\n"}On autopilot.</Text>
          <Text style={s.heroBody}>
            Manage content, generate intelligent metadata, schedule publishing and automate your
            entire content workflow from one powerful platform.
          </Text>

          {checked ? (
            authenticated ? (
              <PrimaryButton
                label="Open Dashboard"
                onPress={() => go("/(tabs)")}
                icon={<ArrowRight size={15} color="#FFFFFF" />}
              />
            ) : (
              <PrimaryButton label="Get Started" onPress={() => go("/login")} />
            )
          ) : (
            <PrimaryButton label="Loading…" onPress={() => {}} disabled busy />
          )}
          <Pressable onPress={scrollToFeatures} hitSlop={8} style={s.secondaryCta}>
            <Text style={s.secondaryCtaText}>Explore features</Text>
            <ChevronDown size={13} color={t.accent} />
          </Pressable>
        </View>

        {/* ------------------------------------------------ workflow strip -- */}
        <Surface tone="navy" padding={16} style={s.pipeline}>
          <Text style={s.pipelineTitle}>From video to published</Text>
          <View style={s.pipelineRow}>
            {[
              { icon: <Film size={17} color="#FFFFFF" />, label: "Content" },
              { icon: <Sparkles size={17} color="#FFFFFF" />, label: "AI" },
              { icon: <CalendarDays size={17} color="#FFFFFF" />, label: "Schedule" },
              { icon: <Send size={17} color="#FFFFFF" />, label: "Publish" },
            ].map((stage, i) => (
              <View key={stage.label} style={s.pipelineStage}>
                <View style={s.pipelineIcon}>{stage.icon}</View>
                <Text style={s.pipelineLabel}>{stage.label}</Text>
                {i < 3 ? <Text style={s.pipelineArrow}>→</Text> : null}
              </View>
            ))}
          </View>
        </Surface>

        {/* ----------------------------------------------------- features -- */}
        <View onLayout={(e) => setFeaturesY(e.nativeEvent.layout.y)}>
          <Text style={s.sectionTitle}>Product capabilities</Text>
          <Surface padding={4}>
            {FEATURES.map((f, i) => (
              <View key={f.n} style={[s.featureRow, i > 0 && s.divider]}>
                <View style={s.featureIconWrap}>
                  <f.icon size={16} color={t.accent} strokeWidth={1.9} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.featureTitle}>
                    {f.n} · {f.title}
                  </Text>
                  <Text style={s.featureBody}>{f.body}</Text>
                </View>
              </View>
            ))}
          </Surface>
        </View>

        {/* -------------------------------------------------- how it works -- */}
        <Text style={s.sectionTitle}>How it works</Text>
        <Surface padding={16}>
          {STEPS.map((step, i) => (
            <View key={step} style={s.stepRow}>
              <View style={s.stepCol}>
                <View style={[s.stepDot, i === 0 && { backgroundColor: t.accent }]}>
                  <Text style={[s.stepDotText, i === 0 && { color: "#FFFFFF" }]}>{i + 1}</Text>
                </View>
                {i < STEPS.length - 1 ? <View style={s.stepLine} /> : null}
              </View>
              <Text style={[s.stepText, i === STEPS.length - 1 && { marginBottom: 0 }]}>{step}</Text>
            </View>
          ))}
        </Surface>

        {/* ---------------------------------------------------- platforms -- */}
        <Text style={s.sectionTitle}>Connected platforms</Text>
        <Surface padding={14}>
          <View style={s.platformGrid}>
            {[
              { label: "YouTube", icon: <MonitorPlay size={16} color={t.text} /> },
              { label: "Instagram", icon: <Camera size={16} color={t.text} /> },
              { label: "Facebook", icon: <Globe size={16} color={t.text} /> },
              { label: "TikTok", icon: <Film size={16} color={t.text} /> },
              { label: "Apify", icon: <Globe size={16} color={t.text} /> },
              { label: "OpenRouter", icon: <Bot size={16} color={t.text} /> },
              { label: "NVIDIA NIM", icon: <Cpu size={16} color={t.text} /> },
              { label: "Telegram", icon: <Send size={16} color={t.text} /> },
            ].map((p) => (
              <View key={p.label} style={[s.platformChip, { maxWidth: (width - 64) / 2 - 6 }]}>
                {p.icon}
                <Text style={s.platformLabel} numberOfLines={1}>
                  {p.label}
                </Text>
              </View>
            ))}
          </View>
        </Surface>

        {/* ------------------------------------------------------ benefits -- */}
        <Text style={s.sectionTitle}>Why VELTRIX</Text>
        <Surface padding={16}>
          {[
            "Centralized content management for every brand you run.",
            "Less repetitive manual work — captions and hashtags are drafted for you.",
            "Automated publishing workflows with retries and a visible queue.",
            "Brand-specific scheduling: times, timezone and daily limits.",
            "Real-time operational visibility: worker heartbeat and event log.",
          ].map((benefit, i) => (
            <View key={benefit} style={[s.benefitRow, i > 0 && s.divider]}>
              <View style={s.benefitDot} />
              <Text style={s.benefitText}>{benefit}</Text>
            </View>
          ))}
        </Surface>

        {/* ---------------------------------------------------- final CTA --- */}
        <Surface tone="navy" padding={20} style={s.finalCta}>
          <Text style={s.finalTitle}>Ready to automate your workflow?</Text>
          <Text style={s.finalBody}>
            {authenticated
              ? "Your workspace is ready — jump back in."
              : "Create your workspace, connect your keys and let the pipeline run."}
          </Text>
          {authenticated ? (
            <PrimaryButton label="Open Dashboard" onPress={() => go("/(tabs)")} />
          ) : (
            <>
              <PrimaryButton label="Get Started" onPress={() => go("/login")} />
              <Pressable onPress={() => go("/login")} style={s.signInRow} hitSlop={8}>
                <LogIn size={13} color="rgba(255,255,255,0.85)" />
                <Text style={s.signInText}>I already have an account — Sign in</Text>
              </Pressable>
            </>
          )}
        </Surface>

        {/* ------------------------------------------------------- footer --- */}
        <View style={s.footer}>
          <Image source={require("../../assets/images/veltrix-logo.png")} style={s.footerLogo} resizeMode="contain" />
          <Text style={s.footerVersion}>
            VELTRIX {Constants.expoConfig?.version ?? "1.0.0"} · Automate. Publish. Amplify.
          </Text>
          <View style={s.footerLinks}>
            <Pressable onPress={() => go("/about")} hitSlop={8}>
              <Text style={s.footerLink}>About</Text>
            </Pressable>
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${webRoutes.connections.replace(/\/dashboard.*/, "")}/legal/privacy`).catch(() => {})}
              hitSlop={8}
            >
              <Text style={s.footerLink}>Privacy</Text>
            </Pressable>
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${webRoutes.connections.replace(/\/dashboard.*/, "")}/legal/terms`).catch(() => {})}
              hitSlop={8}
            >
              <Text style={s.footerLink}>Terms</Text>
            </Pressable>
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${webRoutes.connections.replace(/\/dashboard.*/, "")}/docs`).catch(() => {})}
              hitSlop={8}
            >
              <Text style={s.footerLink}>Support</Text>
            </Pressable>
          </View>
        </View>
        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    nav: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.s,
      paddingHorizontal: spacing.l,
      paddingVertical: spacing.s,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.border,
      backgroundColor: t.surface,
    },
    navLogo: { width: 34, height: 34, borderRadius: 8 },
    navBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    avatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: `${t.accent}16`,
      borderWidth: 1,
      borderColor: `${t.accent}33`,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { color: t.accent, fontSize: 13, fontWeight: "600", fontFamily: font.semiBold },
    content: { paddingHorizontal: spacing.l, paddingTop: spacing.xl, gap: spacing.xl },
    hero: { gap: spacing.s },
    eyebrow: { color: t.muted, fontSize: 11, fontWeight: "500", fontFamily: font.medium, letterSpacing: 1.4 },
    headline: { color: t.text, fontSize: 34, lineHeight: 42, fontWeight: "700", fontFamily: font.bold, letterSpacing: -1 },
    heroBody: { color: t.muted, fontSize: 14, lineHeight: 21, marginTop: 2, maxWidth: 420 , fontFamily: font.regular },
    secondaryCta: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "center", paddingVertical: 6 },
    secondaryCtaText: { color: t.accent, fontSize: 13, fontWeight: "600", fontFamily: font.semiBold },
    pipeline: { gap: spacing.m },
    pipelineTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "600", fontFamily: font.semiBold },
    pipelineRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
    pipelineStage: { flexDirection: "row", alignItems: "center", gap: 6 },
    pipelineIcon: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: "rgba(255,255,255,0.14)",
      alignItems: "center",
      justifyContent: "center",
    },
    pipelineLabel: { color: "rgba(255,255,255,0.9)", fontSize: 11.5, fontWeight: "500", fontFamily: font.medium },
    pipelineArrow: { color: "rgba(255,255,255,0.4)", fontSize: 12, marginLeft: 2 , fontFamily: font.regular },
    sectionTitle: { color: t.text, fontSize: 18, lineHeight: 25, fontWeight: "600", fontFamily: font.semiBold, marginBottom: -spacing.s },
    featureRow: { flexDirection: "row", gap: 12, padding: 12, alignItems: "flex-start" },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border },
    featureIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: `${t.accent}0F`,
      alignItems: "center",
      justifyContent: "center",
    },
    featureTitle: { color: t.text, fontSize: 14, lineHeight: 20, fontWeight: "600", fontFamily: font.semiBold },
    featureBody: { color: t.muted, fontSize: 13, lineHeight: 19, marginTop: 3 , fontFamily: font.regular },
    stepRow: { flexDirection: "row", gap: 12 },
    stepCol: { alignItems: "center" },
    stepDot: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: t.surface2,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: "center",
      justifyContent: "center",
    },
    stepDotText: { color: t.muted, fontSize: 11, fontWeight: "600", fontFamily: font.semiBold },
    stepLine: { width: 2, flex: 1, backgroundColor: t.border, marginVertical: 2, minHeight: 18 },
    stepText: { color: t.text, fontSize: 13.5, lineHeight: 20, flex: 1, paddingBottom: 16 , fontFamily: font.regular },
    platformGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    platformChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface2,
      borderRadius: 9,
      paddingHorizontal: 10,
      height: 34,
      flex: 1,
    },
    platformLabel: { color: t.text, fontSize: 12, fontWeight: "500", fontFamily: font.medium, flexShrink: 1 },
    benefitRow: { flexDirection: "row", gap: 10, paddingVertical: 9, alignItems: "flex-start" },
    benefitDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: t.accent, marginTop: 7 },
    benefitText: { color: t.text, fontSize: 13.5, lineHeight: 20, flex: 1 , fontFamily: font.regular },
    finalCta: { gap: spacing.s },
    finalTitle: { color: "#FFFFFF", fontSize: 20, lineHeight: 27, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.3 },
    finalBody: { color: "rgba(255,255,255,0.75)", fontSize: 13, lineHeight: 19 , fontFamily: font.regular },
    signInRow: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "center", paddingVertical: 4 },
    signInText: { color: "rgba(255,255,255,0.85)", fontSize: 12.5, fontWeight: "500", fontFamily: font.medium },
    footer: { alignItems: "center", gap: spacing.s, paddingTop: spacing.s },
    footerLogo: { width: 92, height: 92, borderRadius: 12 },
    footerVersion: { color: t.faint, fontSize: 11.5 , fontFamily: font.regular },
    footerLinks: { flexDirection: "row", gap: 18 },
    footerLink: { color: t.muted, fontSize: 12, fontWeight: "500", fontFamily: font.medium },
  });
