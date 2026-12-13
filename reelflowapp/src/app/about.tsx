import Constants from "expo-constants";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ExternalLink } from "lucide-react-native";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { GlassCard, SectionHead } from "@/components/glass";
import { DetailHero } from "@/components/hero";
import { Logo } from "@/components/ui";
import { PrimaryButton } from "@/components/forms";
import { webRoutes } from "@/lib/config";
import { isLiveMode } from "@/lib/supabase";
import { font, spacing, TAGLINE, useTheme, type Palette } from "@/lib/theme";

export default function AboutScreen() {
  const t = useTheme().palette;
  const s = makeStyles(t);
  const router = useRouter();

  return (
    <View style={s.safe}>
      <DetailHero title="About" subtitle={`Version ${Constants.expoConfig?.version ?? "1.0.0"}`} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <GlassCard padding={20}>
          <View style={s.brand}>
            <Logo size={56} />
            <View>
              <Text style={s.name}>VELTRIX</Text>
              <Text style={s.tagline}>{TAGLINE}</Text>
            </View>
          </View>
          <Text style={s.body}>
            VELTRIX collects the videos you already own from TikTok profiles, writes titles and
            descriptions with your own AI provider, and publishes them to YouTube, Instagram,
            Facebook and TikTok on the schedule you set.
          </Text>
        </GlassCard>

        <SectionHead title="How it runs" />
        <GlassCard padding={16}>
          <Text style={s.bullet}>1. Scraper reads your TikTok profiles on your interval.</Text>
          <Text style={s.bullet}>2. AI writer produces title, description and hashtags.</Text>
          <Text style={s.bullet}>3. Queue places each video on the brand's posting slots.</Text>
          <Text style={s.bullet}>4. Uploader publishes per platform with retries and backoff.</Text>
        </GlassCard>

        <SectionHead title="Build" />
        <GlassCard padding={16}>
          <View style={s.kv}>
            <Text style={s.k}>Version</Text>
            <Text style={s.v}>{Constants.expoConfig?.version ?? "1.0.0"}</Text>
          </View>
          <View style={s.kv}>
            <Text style={s.k}>Mode</Text>
            <Text style={s.v}>{isLiveMode ? "Live" : "Demo"}</Text>
          </View>
          <View style={s.kv}>
            <Text style={s.k}>Bundle</Text>
            <Text style={s.v}>{Constants.expoConfig?.slug ?? "reelflowapp"}</Text>
          </View>
        </GlassCard>

        <PrimaryButton
          label="Open dashboard"
          tone="quiet"
          onPress={() => WebBrowser.openBrowserAsync(webRoutes.settings).catch(() => {})}
          icon={<ExternalLink size={15} color={t.text} />}
        />
      </ScrollView>
    </View>
  );
}

const makeStyles = (t: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    content: { paddingHorizontal: spacing.l, paddingBottom: spacing.xxl, gap: spacing.s, paddingTop: spacing.l },
    brand: { flexDirection: "row", alignItems: "center", gap: spacing.m, marginBottom: spacing.m },
    name: { color: t.text, fontSize: 22, fontWeight: "700", fontFamily: font.bold, letterSpacing: 1.5 },
    tagline: { color: t.muted, fontSize: 12, marginTop: 2 , fontFamily: font.regular },
    body: { color: t.muted, fontSize: 13, lineHeight: 20 , fontFamily: font.regular },
    bullet: { color: t.muted, fontSize: 12.5, lineHeight: 21 , fontFamily: font.regular },
    kv: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
    k: { color: t.muted, fontSize: 12.5 , fontFamily: font.regular },
    v: { color: t.text, fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
  });
