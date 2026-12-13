/** Animated launch screen (stage 2 of the splash sequence).
 *
 *  Stage 1 is the native splash from app.json (light brand background + logo),
 *  which Expo hides once the first frame is painted — no white flash.
 *  Stage 2 is this overlay: logo settles in, wordmark and tagline fade up, then
 *  the whole layer cross-fades into the resolved route. It is *not* a loading
 *  timer: the parent hides it the moment auth + theme + settings are resolved,
 *  so it can disappear after one frame on a warm start. */

import { useEffect } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { Logo } from "@/components/ui";
import { font, spacing, TAGLINE, useTheme } from "@/lib/theme";

export function LaunchScreen({ ready, onDone }: { ready: boolean; onDone?: () => void }) {
  const t = useTheme().palette;
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();

  const mark = useSharedValue(reduced ? 1 : 0);
  const word = useSharedValue(reduced ? 1 : 0);
  const glow = useSharedValue(reduced ? 1 : 0);
  const layer = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      mark.value = 1;
      word.value = 1;
      glow.value = 1;
      return;
    }
    const ease = Easing.out(Easing.cubic);
    glow.value = withTiming(1, { duration: 520, easing: ease });
    mark.value = withTiming(1, { duration: 460, easing: Easing.out(Easing.back(1.1)) });
    word.value = withDelay(120, withTiming(1, { duration: 380, easing: ease }));
  }, [glow, mark, reduced, word]);

  useEffect(() => {
    if (!ready) return;
    layer.value = withTiming(0, { duration: reduced ? 0 : 240, easing: Easing.in(Easing.quad) }, (done) => {
      if (done && onDone) runOnJS(onDone)();
    });
  }, [layer, onDone, ready, reduced]);

  const markStyle = useAnimatedStyle(() => ({
    opacity: mark.value,
    transform: [{ scale: 0.88 + mark.value * 0.12 }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value,
    transform: [{ translateY: (1 - word.value) * 10 }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value * 0.5,
    transform: [{ scale: 0.7 + glow.value * 0.45 }],
  }));
  const layerStyle = useAnimatedStyle(() => ({ opacity: layer.value }));

  const markSize = Math.min(96, Math.round(width * 0.24));

  return (
    <Animated.View pointerEvents="none" style={[styles.fill, layerStyle]}>
      <LinearGradient
        colors={
          t.mode === "atlas"
            ? ["#FFFFFF", "#F7F8FA", `${t.accent}0F`]
            : ["#080D18", "#0B1222", `${t.accent}1F`]
        }
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        style={[
          styles.glow,
          { backgroundColor: t.accent, width: markSize * 2.4, height: markSize * 2.4, borderRadius: markSize },
          glowStyle,
        ]}
      />
      <View style={styles.center}>
        <Animated.View style={markStyle}>
          <Logo size={markSize} />
        </Animated.View>
        <Animated.View style={[styles.wordBlock, wordStyle]}>
          <Text style={[styles.wordmark, { color: t.text }]}>VELTRIX</Text>
          <Text style={[styles.tagline, { color: t.muted }]}>{TAGLINE}</Text>
        </Animated.View>
      </View>
      <Animated.View style={[styles.footer, wordStyle]}>
        <Text style={[styles.footerText, { color: t.faint }]}>TikTok → YouTube · Instagram · Facebook</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 50,
  },
  glow: { position: "absolute", opacity: 0.35 },
  center: { alignItems: "center", gap: spacing.xl },
  wordBlock: { alignItems: "center", gap: 6 },
  wordmark: { fontSize: 30, fontWeight: "700", letterSpacing: -1 , fontFamily: font.regular },
  tagline: { fontSize: 13, fontWeight: "500", fontFamily: font.medium, letterSpacing: 0.2 },
  footer: { position: "absolute", bottom: 56 },
  footerText: { fontSize: 11, letterSpacing: 0.6 , fontFamily: font.regular },
});
