import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useMemo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { queryClient } from "@/lib/query-client";
import { AuthProvider } from "@/lib/auth-context";
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import type { Palette } from "@/constants/colors";
import { PreferencesProvider, usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";

SplashScreen.preventAutoHideAsync();

const createStyles = (theme: Palette) => StyleSheet.create({
  outer: {
    flex: 1,
    alignItems: "center",
    backgroundColor: theme.surfaceSecondary,
  },
  frame: {
    flex: 1,
    width: "100%",
    maxWidth: 480,
    backgroundColor: theme.background,
  },
});

function RootLayoutNav() {
  const { theme, t } = usePreferences();
  const { isTablet, isDesktop } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme), [theme]);
  // Phone frame on phones, wider centred shell on tablet, full-bleed
  // shell on desktop web (screens cap their own content width).
  const frameMaxWidth = isDesktop ? "100%" : isTablet ? 720 : 480;
  return (
    <View style={styles.outer}>
      <View style={[styles.frame, { maxWidth: frameMaxWidth }]}>
        <Stack
          screenOptions={{ headerBackTitle: t("common.back"), animation: "slide_from_right" }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "none" }} />
          <Stack.Screen
            name="auth"
            options={{ headerShown: false, presentation: "modal", animation: "fade_from_bottom" }}
          />
          <Stack.Screen name="event/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="report/[eventId]/[taskId]" options={{ headerShown: false }} />
          <Stack.Screen name="admin" options={{ headerShown: false }} />
        </Stack>
      </View>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  // Expo's static HTML rendering drops <link rel="icon"> from +html.tsx;
  // register the favicon set at runtime instead (svg + ico + apple-touch).
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const addLink = (rel: string, href: string, type?: string, sizes?: string) => {
      if (document.querySelector(`link[rel="${rel}"][href="${href}"]`)) return;
      const link = document.createElement("link");
      link.rel = rel;
      link.href = href;
      if (type) link.type = type;
      if (sizes) link.setAttribute("sizes", sizes);
      document.head.appendChild(link);
    };
    addLink("icon", "/favicon.svg", "image/svg+xml");
    addLink("icon", "/favicon.ico", undefined, "16x16 32x32 48x48");
    addLink("apple-touch-icon", "/apple-touch-icon.png");
  }, []);

  if (!fontsLoaded) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <ErrorBoundary>
          <AuthProvider>
            <GestureHandlerRootView>
              <KeyboardProvider>
                <RootLayoutNav />
              </KeyboardProvider>
            </GestureHandlerRootView>
          </AuthProvider>
        </ErrorBoundary>
      </PreferencesProvider>
    </QueryClientProvider>
  );
}
