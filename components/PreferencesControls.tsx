import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Palette } from "@/constants/colors";
import { usePreferences, type ThemeMode } from "@/lib/preferences";
import type { Language, TranslationKey } from "@/lib/i18n";
import { AnimatedPressable } from "@/components/AnimatedPressable";

const THEME_CYCLE: ThemeMode[] = ["light", "dark", "system"];

const THEME_ICONS: Record<ThemeMode, string> = {
  light: "sunny-outline",
  dark: "moon-outline",
  system: "contrast-outline",
};

const THEME_SWITCH_LABELS: Record<ThemeMode, TranslationKey> = {
  light: "preferences.switchToLight",
  dark: "preferences.switchToDark",
  system: "preferences.switchToSystem",
};

/**
 * The single place for language/theme switching: one-tap buttons in
 * screen headers. The globe chip shows the current language code and
 * switches to the other language; the theme button cycles
 * Light → Dark → System with an icon for the current mode.
 */
export function HeaderPreferenceButtons() {
  const { theme, t, language, setLanguage, themeMode, setThemeMode } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const nextLanguage: Language = language === "en" ? "ru" : "en";
  const nextTheme: ThemeMode =
    THEME_CYCLE[(THEME_CYCLE.indexOf(themeMode) + 1) % THEME_CYCLE.length];

  return (
    <View style={styles.headerRow}>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={nextLanguage === "ru" ? "Русский" : "English"}
        style={styles.quickButton}
        onPress={() => setLanguage(nextLanguage)}
      >
        <Ionicons name="globe-outline" size={16} color={theme.tint} />
        <Text style={styles.quickButtonText}>{language === "en" ? "EN" : "RU"}</Text>
      </AnimatedPressable>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={t(THEME_SWITCH_LABELS[nextTheme])}
        style={[styles.quickButton, styles.quickButtonIcon]}
        onPress={() => setThemeMode(nextTheme)}
      >
        <Ionicons name={THEME_ICONS[themeMode] as any} size={16} color={theme.tint} />
      </AnimatedPressable>
    </View>
  );
}

const createStyles = (theme: Palette) =>
  StyleSheet.create({
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexShrink: 0,
    },
    quickButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 36,
      paddingHorizontal: 12,
      borderRadius: 18,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    quickButtonIcon: {
      width: 36,
      paddingHorizontal: 0,
    },
    quickButtonText: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: theme.text,
    },
  });
