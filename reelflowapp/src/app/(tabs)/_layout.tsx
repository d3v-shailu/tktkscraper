import { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import { BlurView } from "expo-blur";
import { Film, Home, ScrollText, Settings, Store } from "lucide-react-native";
import { Platform, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useMemo } from "react";
import { useTheme, motion } from "@/lib/theme";

/** Premium floating glass tab bar: icons only, springy active pill, haptics. */
export default function TabsLayout() {
  const { palette } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "transparent" },
        tabBarActiveTintColor: palette.text,
        tabBarInactiveTintColor: palette.muted,
        tabBarShowLabel: false,
        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: palette.glassBg,
            borderColor: palette.glassBorder,
            shadowColor: palette.shadow,
            shadowOpacity: palette.shadowOpacity,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
          },
        ],
        tabBarBackground: () => (
          <BlurView intensity={palette.blurIntensity} tint={palette.glassTint} style={StyleSheet.absoluteFill} />
        ),
      }}
      screenListeners={{
        tabPress: () => Haptics.selectionAsync().catch(() => {}),
      }}
    >
      <Tabs.Screen name="index" options={icon("Home", (p) => <Home {...p} />)} />
      <Tabs.Screen name="queue" options={icon("Queue", (p) => <Film {...p} />)} />
      <Tabs.Screen name="brands" options={icon("Brands", (p) => <Store {...p} />)} />
      <Tabs.Screen name="activity" options={icon("Activity", (p) => <ScrollText {...p} />)} />
      <Tabs.Screen name="settings" options={icon("Settings", (p) => <Settings {...p} />)} />
    </Tabs>
  );
}

/** Shared tab options: icon-only, animated pill, accessible label. */
function icon(
  title: string,
  render: (p: { size: number; strokeWidth: number }) => React.ReactNode,
) {
  return {
    title,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({ color, focused }: { color: unknown; focused: boolean }) => (
      <TabIcon color={color as string} focused={focused}>
        {render({ size: 21, strokeWidth: focused ? 2.4 : 1.8 })}
      </TabIcon>
    ),
  };
}

/** Animated active pill behind the focused icon. */
function TabIcon({ color, focused, children }: { color: string; focused: boolean; children: React.ReactNode }) {
  const { palette } = useTheme();
  const v = useSharedValue(focused ? 1 : 0);
  const anim = useAnimatedStyle(() => ({
    opacity: v.value,
    transform: [{ scale: 0.7 + v.value * 0.3 }],
  }));
  if (focused && v.value !== 1) v.value = withSpring(1, motion.spring);
  return (
    <View style={styles.slot}>
      {focused ? (
        <Animated.View style={[styles.pill, anim, { backgroundColor: `${palette.accent}1E`, borderColor: `${palette.accent}40` }]} />
      ) : null}
      <View style={styles.icon}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 16 : 12,
    left: 20,
    right: 20,
    height: 60,
    borderRadius: 22,
    borderWidth: 1,
    paddingTop: 6,
    paddingHorizontal: 8,
    overflow: "hidden",
    elevation: 0,
  },
  slot: { alignItems: "center", justifyContent: "center", width: 44, height: 44 },
  pill: { position: "absolute", width: 44, height: 36, borderRadius: 12, borderWidth: 1 },
  icon: { alignItems: "center", justifyContent: "center" },
});
