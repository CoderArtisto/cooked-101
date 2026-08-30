import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { useEffect } from "react";
import { LogBox } from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar } from "expo-status-bar";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { SessionProvider } from "@/src/session";
import { ToastProvider } from "@/src/components/Toast";

// Disable logbox errors etc so that users can see the app
// and agent works as expected.
LogBox.ignoreAllLogs(true)

// Keep the native splash visible from cold start until icon fonts register.
// Required because @expo/vector-icons' componentDidMount fallback fires
// Font.loadAsync against a broken vendor path if any <Icon> mounts before
// the family is registered — which throws on Android Expo Go.
SplashScreen.preventAutoHideAsync();

const CDN = "https://cdn.jsdelivr.net/fontsource/fonts/plus-jakarta-sans@latest";

export default function RootLayout() {
  const [loaded, error] = useIconFonts();
  const [pjsLoaded, pjsError] = useFonts({
    PJS_400: `${CDN}/latin-400-normal.ttf`,
    PJS_500: `${CDN}/latin-500-normal.ttf`,
    PJS_600: `${CDN}/latin-600-normal.ttf`,
    PJS_700: `${CDN}/latin-700-normal.ttf`,
    PJS_800: `${CDN}/latin-800-normal.ttf`,
  });

  useEffect(() => {
    if ((loaded || error) && (pjsLoaded || pjsError)) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error, pjsLoaded, pjsError]);

  // If the CDN is unreachable we fall through on error rather than wedging
  // the app — icons will tofu, but the app still boots.
  if (!loaded && !error) return null;
  if (!pjsLoaded && !pjsError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <SessionProvider>
            <ToastProvider>
              <StatusBar style="dark" />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="rules" options={{ presentation: "modal" }} />
                <Stack.Screen name="leaderboard" options={{ presentation: "modal" }} />
                <Stack.Screen name="comments/[id]" options={{ presentation: "modal" }} />
              </Stack>
            </ToastProvider>
          </SessionProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
