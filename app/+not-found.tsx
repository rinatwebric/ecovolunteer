import { useMemo } from "react";
import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";

export default function NotFoundScreen() {
  const { theme, t } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <>
      <Stack.Screen options={{ title: t("notFound.title") }} />
      <View style={styles.container}>
        <Ionicons name="leaf-outline" size={56} color={theme.tabIconDefault} />
        <Text style={styles.title}>{t("notFound.heading")}</Text>
        <Text style={styles.subtitle}>{t("notFound.subtitle")}</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>{t("common.home")}</Text>
        </Link>
      </View>
    </>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 10,
    backgroundColor: theme.background,
  },
  title: {
    fontSize: 20,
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
  link: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: theme.tint,
  },
  linkText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
