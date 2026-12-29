import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Platform, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors, { type ColorSchemeName, type Palette } from "@/constants/colors";
import {
  LOCALES,
  getCurrentLanguage,
  setCurrentLanguage,
  translate,
  type Language,
  type TranslationKey,
} from "@/lib/i18n";
import { queryClient } from "@/lib/query-client";

export type ThemeMode = "light" | "dark" | "system";

export interface PreferencesContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  resolvedTheme: ColorSchemeName;
  theme: Palette;
  locale: string;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const STORAGE_KEY = "ecovolunteer-preferences";

interface StoredPreferences {
  language?: Language;
  themeMode?: ThemeMode;
}

function readWebStored(): StoredPreferences {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as StoredPreferences;
    }
  } catch {
    // Storage unavailable — defaults apply.
  }
  return {};
}

function initialThemeMode(): ThemeMode {
  if (Platform.OS === "web") {
    const stored = readWebStored().themeMode;
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  }
  return "system";
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const DEFAULT_VALUE: PreferencesContextValue = {
  language: "en",
  setLanguage: () => {},
  themeMode: "system",
  setThemeMode: () => {},
  resolvedTheme: "light",
  theme: Colors.light,
  locale: LOCALES.en,
  t: (key, params) => translate("en", key, params),
};

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [language, setLanguageState] = useState<Language>(() => getCurrentLanguage());
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => initialThemeMode());

  const languageRef = useRef(language);
  const themeModeRef = useRef(themeMode);

  const persist = useCallback((next: StoredPreferences) => {
    const payload = JSON.stringify({
      language: next.language ?? languageRef.current,
      themeMode: next.themeMode ?? themeModeRef.current,
    });
    if (Platform.OS === "web") {
      try {
        window.localStorage?.setItem(STORAGE_KEY, payload);
      } catch {
        // Storage unavailable — preference simply won't persist.
      }
    } else {
      AsyncStorage.setItem(STORAGE_KEY, payload).catch(() => {});
    }
  }, []);

  // Native: preferences load asynchronously from AsyncStorage.
  useEffect(() => {
    if (Platform.OS === "web") return;
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        const parsed = JSON.parse(raw) as StoredPreferences;
        if (parsed.language === "en" || parsed.language === "ru") {
          if (parsed.language !== languageRef.current) {
            languageRef.current = parsed.language;
            setCurrentLanguage(parsed.language);
            setLanguageState(parsed.language);
          }
        }
        if (
          parsed.themeMode === "light" ||
          parsed.themeMode === "dark" ||
          parsed.themeMode === "system"
        ) {
          themeModeRef.current = parsed.themeMode;
          setThemeModeState(parsed.themeMode);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const setLanguage = useCallback(
    (lang: Language) => {
      if (lang === languageRef.current) return;
      languageRef.current = lang;
      setCurrentLanguage(lang);
      setLanguageState(lang);
      persist({ language: lang });
      // Demo-mode data (event/task titles) is localized at fetch time;
      // drop cached queries so titles re-map in the new language.
      void queryClient.invalidateQueries();
    },
    [persist]
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      if (mode === themeModeRef.current) return;
      themeModeRef.current = mode;
      setThemeModeState(mode);
      persist({ themeMode: mode });
    },
    [persist]
  );

  const resolvedTheme: ColorSchemeName =
    themeMode === "system"
      ? systemScheme === "dark"
        ? "dark"
        : "light"
      : themeMode;

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(language, key, params),
    [language]
  );

  const value = useMemo<PreferencesContextValue>(
    () => ({
      language,
      setLanguage,
      themeMode,
      setThemeMode,
      resolvedTheme,
      theme: Colors[resolvedTheme],
      locale: LOCALES[language],
      t,
    }),
    [language, setLanguage, themeMode, setThemeMode, resolvedTheme, t]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

/** Falls back to English/light defaults outside the provider (error screens). */
export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext) ?? DEFAULT_VALUE;
}
