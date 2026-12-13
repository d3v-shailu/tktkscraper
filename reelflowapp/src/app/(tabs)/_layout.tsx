import { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import { BlurView } from "expo-blur";
import { CalendarDays, Film, Grid2x2, Home, Store } from "lucide-react-native";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { font, useTheme } from "@/lib/theme";

/** Compact labelled tab bar: icon + caption, translucent surface, active tint. */
export default function TabsLayout() {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, Platform.OS === "ios" ? 14 : 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.bg },
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.muted,
        tabBarShowLabel: true,
        tabBarLabelStyle: styles.label,
        tabBarItemStyle: styles.item,
        tabBarStyle: [
          styles.tabBar,
          {
            height: 58 + bottom,
            paddingBottom: bottom,
            backgroundColor: palette.glassBg,
            borderTopColor: palette.border,
          },
        ],
        tabBarBackground: () => (
          <BlurView
            intensity={palette.blurIntensity}
            tint={palette.glassTint}
            style={StyleSheet.absoluteFill}
          />
        ),
      }}
      screenListeners={{ tabPress: () => Haptics.selectionAsync().catch(() => {}) }}
    >
      <Tabs.Screen
        name="index"
        options={tab("Home", (c, f) => <Home size={21} color={c} strokeWidth={f ? 2.2 : 1.8} />)}
      />
      <Tabs.Screen
        name="queue"
        options={tab("Content", (c, f) => <Film size={21} color={c} strokeWidth={f ? 2.2 : 1.8} />)}
      />
      <Tabs.Screen
        name="calendar"
        options={tab("Calendar", (c, f) => (
          <CalendarDays size={21} color={c} strokeWidth={f ? 2.2 : 1.8} />
        ))}
      />
      <Tabs.Screen
        name="brands"
        options={tab("Brands", (c, f) => <Store size={21} color={c} strokeWidth={f ? 2.2 : 1.8} />)}
      />
      <Tabs.Screen
        name="more"
        options={tab("More", (c, f) => <Grid2x2 size={21} color={c} strokeWidth={f ? 2.2 : 1.8} />)}
      />
    </Tabs>
  );
}

function tab(
  label: string,
  icon: (color: string, focused: boolean) => React.ReactNode,
) {
  return {
    title: label,
    tabBarAccessibilityLabel: label,
    tabBarIcon: ({ color, focused }: { color: unknown; focused: boolean }) => (
      <View style={styles.iconWrap}>{icon(String(color), focused)}</View>
    ),
  };
}

const styles = StyleSheet.create({
  tabBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    elevation: 0,
  },
  item: { paddingTop: 6 },
  label: { fontSize: 10.5, fontWeight: "600", fontFamily: font.semiBold, marginTop: 1 },
  iconWrap: { alignItems: "center", justifyContent: "center", height: 22 },
});
