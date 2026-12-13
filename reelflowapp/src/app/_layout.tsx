import { Stack } from "expo-router";
import { useFonts } from "@expo-google-fonts/manrope";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LaunchScreen } from "@/components/launch";
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from "@expo-google-fonts/manrope";
import { BootProvider, useBoot } from "@/lib/boot";
import { ThemeProvider, useTheme } from "@/lib/theme";

// Keep the native splash up until the first React frame is ready, so there is
// no white flash between the OS splash and the animated launch screen.
SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const { palette } = useTheme();
  const { ready } = useBoot();
  const [launchDone, setLaunchDone] = useState(false);
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
    // Safety net: never leave a user on the launch overlay or the native
    // splash if the gate or font loading stalls.
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
      setLaunchDone(true);
    }, 6000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <StatusBar style={palette.mode === "atlas" ? "dark" : "light"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bg },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
        <Stack.Screen name="login" options={{ animation: "fade" }} />
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
        <Stack.Screen name="video/[id]" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="brand/[id]" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="welcome" options={{ animation: "fade" }} />
        <Stack.Screen name="connections" />
        <Stack.Screen name="account" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="activity" />
        <Stack.Screen name="about" />
      </Stack>
      {launchDone ? null : <LaunchScreen ready={ready} onDone={() => setLaunchDone(true)} />}
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <SafeAreaProvider>
          <BootProvider>
            <Shell />
          </BootProvider>
        </SafeAreaProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
