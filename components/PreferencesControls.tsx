import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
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
  });
