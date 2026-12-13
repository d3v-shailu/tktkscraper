import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ArrowRight, KeyRound, MonitorPlay, Sparkles } from "lucide-react-native";
import { useRef, useState, type ReactNode } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { GlassCard } from "@/components/glass";
import { Logo } from "@/components/ui";
import { markOnboarded } from "@/lib/boot";
import { radius, spacing, useTheme, type Palette } from "@/lib/theme";

interface Slide {
  key: string;
  icon: ReactNode;
  title: string;
  body: string;
}

function useSlides(): Slide[] {
  const t = useTheme().palette;
  return [
    {
      key: "scrape",
      icon: <Sparkles size={30} color={t.accent} strokeWidth={1.8} />,
      title: "Scrape once,\npublish everywhere",
      body: "Point ReelFlow at the TikTok profiles you already own. New videos are picked up, queued and published on your schedule.",
    },
    {
      key: "ai",
      icon: <MonitorPlay size={30} color={t.accent3} strokeWidth={1.8} />,
      title: "Your accounts,\nyour guardrails",
      body: "Per-brand publishing plans: videos per day, posting times, timezone, platforms and queue order — all editable from your phone.",
    },
    {
      key: "keys",
      icon: <KeyRound size={30} color={t.warn} strokeWidth={1.8} />,
      title: "Bring your\nown keys",
      body: "Your Apify, AI provider and platform credentials stay in your own Supabase project. No shared pools, no reselling.",
    },
  ];
}

export default function Onboarding() {
  const t = useTheme().palette;
  const s = useStyles(t);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const list = useRef<FlatList<Slide>>(null);
  const [index, setIndex] = useState(0);
  const slides = useSlides();
  const last = index === slides.length - 1;

  const finish = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await markOnboarded();
    router.replace("/login");
  };

  const next = () => {
    if (last) return void finish();
    Haptics.selectionAsync().catch(() => {});
    list.current?.scrollToOffset({ offset: width * (index + 1), animated: true });
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const page = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
    if (page !== index) setIndex(page);
  };

  return (
    <SafeAreaView style={s.safe}>
      <LinearGradient
        colors={[`${t.accent}22`, "transparent"]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.4, y: 0.6 }}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      <View style={s.top}>
        <View style={s.brand}>
          <Logo size={34} glow={false} />
          <Text style={s.brandText}>ReelFlow</Text>
        </View>
        {!last ? (
          <Pressable onPress={finish} hitSlop={10} accessibilityRole="button">
            <Text style={s.skip}>Skip</Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        ref={list}
        data={slides}
        keyExtractor={(item) => item.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        renderItem={({ item }) => (
          <View style={[s.slide, { width }]}>
            <GlassCard style={s.iconCard} padding={22}>
              {item.icon}
            </GlassCard>
            <Animated.Text entering={FadeInDown.duration(320)} style={s.title}>
              {item.title}
            </Animated.Text>
            <Text style={s.body}>{item.body}</Text>
          </View>
        )}
      />

      <View style={s.bottom}>
        <View style={s.dots}>
          {slides.map((slide, i) => (
            <View
              key={slide.key}
              style={[s.dot, i === index ? { backgroundColor: t.accent, width: 22 } : { backgroundColor: t.border }]}
            />
          ))}
        </View>
        <Pressable
          onPress={next}
          accessibilityRole="button"
          style={({ pressed }) => [s.cta, { opacity: pressed ? 0.9 : 1 }]}
        >
          <Text style={s.ctaText}>{last ? "Get started" : "Continue"}</Text>
          <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.6} />
        </Pressable>
        <Text style={s.footnote}>
          Bring your own Supabase, Apify and platform credentials.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const useStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    top: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.s,
    },
    brand: { flexDirection: "row", alignItems: "center", gap: 10 },
    brandText: { color: t.text, fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
    skip: { color: t.muted, fontSize: 13.5, fontWeight: "600" },
    slide: { alignItems: "center", paddingHorizontal: spacing.xl, paddingTop: 56, gap: spacing.l },
    iconCard: { width: 76, height: 76, alignItems: "center", justifyContent: "center" },
    title: {
      color: t.text,
      fontSize: 27,
      lineHeight: 34,
      fontWeight: "800",
      letterSpacing: -0.9,
      textAlign: "center",
      marginTop: spacing.s,
    },
    body: {
      color: t.muted,
      fontSize: 14.5,
      lineHeight: 22,
      textAlign: "center",
      maxWidth: 330,
    },
    bottom: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.l },
    dots: { flexDirection: "row", justifyContent: "center", gap: 6 },
    dot: { height: 6, width: 6, borderRadius: 3 },
    cta: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.s,
      height: 54,
      borderRadius: radius.m,
      backgroundColor: t.accent,
    },
    ctaText: { color: "#FFFFFF", fontSize: 15.5, fontWeight: "700" },
    footnote: { color: t.faint, fontSize: 11.5, textAlign: "center" },
  });
