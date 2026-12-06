import { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import { Film, Home, Settings, Store } from "lucide-react-native";
import { useMemo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useTheme } from "@/lib/theme";

/** Instagram-style tab bar: icons only, active dot, no labels. */
export default function TabsLayout() {
  const { palette } = useTheme();
  const s = useMemo(() => makeStyles(palette), [palette]);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.bg },
        tabBarActiveTintColor: palette.text,
        tabBarInactiveTintColor: palette.muted,
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: palette.bg,
          borderTopColor: palette.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: Platform.OS === "ios" ? 84 : 60,
          paddingTop: 8,
        },
      }}
      screenListeners={{
        tabPress: () => Haptics.selectionAsync().catch(() => {}),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <View style={s.slot}>
              <Home color={color} size={24} strokeWidth={focused ? 2.4 : 1.8} />
              {focused ? <View style={s.dot} /> : null}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="queue"
        options={{
          title: "Queue",
          tabBarIcon: ({ color, focused }) => (
            <View style={s.slot}>
              <Film color={color} size={24} strokeWidth={focused ? 2.4 : 1.8} />
              {focused ? <View style={s.dot} /> : null}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="brands"
        options={{
          title: "Brands",
          tabBarIcon: ({ color, focused }) => (
            <View style={s.slot}>
              <Store color={color} size={24} strokeWidth={focused ? 2.4 : 1.8} />
              {focused ? <View style={s.dot} /> : null}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, focused }) => (
            <View style={s.slot}>
              <Settings color={color} size={24} strokeWidth={focused ? 2.4 : 1.8} />
              {focused ? <View style={s.dot} /> : null}
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

function makeStyles(t: ReturnType<typeof useTheme>["palette"]) {
  return StyleSheet.create({
    slot: { alignItems: "center", justifyContent: "center", gap: 4 },
    dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: t.accent },
  });
}
