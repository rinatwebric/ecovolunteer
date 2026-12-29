import { useMemo } from "react";
import { Stack, router } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useAuth } from "@/lib/auth-context";

export default function AdminLayout() {
  const { theme, t } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={theme.tint} />
      </View>
    );
  }

  if (!user?.isAdmin) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>{t("admin.accessDeniedTitle")}</Text>
        <Text style={styles.subtitle}>
          {user
            ? t("admin.accessDeniedNoRights")
            : t("admin.accessDeniedSignIn")}
        </Text>
        <Pressable style={styles.button} onPress={() => router.replace("/")}>
          <Text style={styles.buttonText}>{t("common.home")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="event-form" />
      <Stack.Screen name="location-picker" />
      <Stack.Screen name="task-form" />
      <Stack.Screen name="reports" />
    </Stack>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 10,
    backgroundColor: theme.background,
  },
  title: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    textAlign: "center",
  },
  button: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: theme.tint,
  },
  buttonText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
