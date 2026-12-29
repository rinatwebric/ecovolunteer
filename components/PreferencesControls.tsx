import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Palette } from "@/constants/colors";
import { usePreferences, type ThemeMode } from "@/lib/preferences";
import type { Language } from "@/lib/i18n";
import { AnimatedPressable } from "@/components/AnimatedPressable";

const LANGUAGE_OPTIONS: { lang: Language; label: string }[] = [
  { lang: "en", label: "English" },
  { lang: "ru", label: "Русский" },
];

/**
 * Language + theme segmented controls. Segments have a fixed height and
 * centered content so a row can never stretch them; the selected segment
 * carries the brand tint (color on the data/selection, not on chrome).
 */
export function PreferencesControls() {
  const { theme, t, language, setLanguage, themeMode, setThemeMode } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const themeOptions: { mode: ThemeMode; label: string }[] = [
    { mode: "light", label: t("preferences.themeLight") },
    { mode: "dark", label: t("preferences.themeDark") },
    { mode: "system", label: t("preferences.themeSystem") },
  ];

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{t("preferences.language")}</Text>
      <View style={styles.segmentRow}>
        {LANGUAGE_OPTIONS.map((option) => {
          const active = language === option.lang;
          return (
            <AnimatedPressable
              key={option.lang}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: active }}
              style={[styles.segment, active && styles.segmentActive]}
              onPress={() => setLanguage(option.lang)}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {option.label}
              </Text>
            </AnimatedPressable>
          );
        })}
      </View>

      <Text style={[styles.label, styles.labelSecond]}>{t("preferences.theme")}</Text>
      <View style={styles.segmentRow}>
        {themeOptions.map((option) => {
          const active = themeMode === option.mode;
          return (
            <AnimatedPressable
              key={option.mode}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: active }}
              style={[styles.segment, active && styles.segmentActive]}
              onPress={() => setThemeMode(option.mode)}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {option.label}
              </Text>
            </AnimatedPressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * One-tap language/theme toggles for screen headers: globe chip shows the
 * current language code and switches to the other one; the icon button
 * flips between light and dark (the full Light/Dark/System choice stays
 * in the segmented card below on Profile).
 */
export function HeaderPreferenceButtons() {
  const { theme, t, language, setLanguage, resolvedTheme, setThemeMode } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const nextLanguage: Language = language === "en" ? "ru" : "en";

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
        accessibilityLabel={resolvedTheme === "dark" ? t("preferences.themeLight") : t("preferences.themeDark")}
        style={[styles.quickButton, styles.quickButtonIcon]}
        onPress={() => setThemeMode(resolvedTheme === "dark" ? "light" : "dark")}
      >
        <Ionicons name={resolvedTheme === "dark" ? "sunny-outline" : "moon-outline"} size={16} color={theme.tint} />
      </AnimatedPressable>
    </View>
  );
}

const createStyles = (theme: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 14,
      padding: 16,
    },
    label: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: theme.text,
      marginBottom: 8,
    },
    labelSecond: {
      marginTop: 16,
    },
    segmentRow: {
      flexDirection: "row",
      gap: 8,
    },
    segment: {
      flex: 1,
      height: 38,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 19,
      backgroundColor: theme.surfaceSecondary,
      paddingHorizontal: 10,
    },
    segmentActive: {
      backgroundColor: theme.tint,
    },
    segmentText: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: theme.textSecondary,
    },
    segmentTextActive: {
      color: "#fff",
    },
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
