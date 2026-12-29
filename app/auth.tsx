import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";
import { useAuth } from "@/lib/auth-context";
import { isDemoMode } from "@/lib/data-mode";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { HeaderPreferenceButtons } from "@/components/PreferencesControls";

export default function AuthScreen() {
  const { theme, t } = usePreferences();
  const { isDesktop, height } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { login, register, loginAsDemo } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const goBackOrHome = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleSubmit = async () => {
    setError("");
    if (!email.trim() || !password.trim()) {
      setError(t("error.requiredFields"));
      return;
    }
    if (!isLogin && !fullName.trim()) {
      setError(t("auth.requiredNameFull"));
      return;
    }
    setLoading(true);
    try {
      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await register(
          email.trim(),
          password,
          fullName.trim(),
          city.trim() || undefined
        );
      }
      goBackOrHome();
    } catch (err: any) {
      setError(err.message || t("common.somethingWrong"));
    }
    setLoading(false);
  };

  const handleDemoLogin = async (role: "user" | "admin") => {
    setError("");
    setLoading(true);
    try {
      await loginAsDemo(role);
      goBackOrHome();
    } catch (err: any) {
      setError(err.message || t("auth.demoLoginFailed"));
    }
    setLoading(false);
  };

  const topInset = Platform.OS === "web" ? 0 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.scrollContentDesktop,
          isDesktop
            ? { minHeight: height }
            : { paddingTop: topInset + 16, paddingBottom: bottomInset + 16 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {isDesktop ? (
          <View style={styles.brandPanel}>
            <Pressable style={styles.brandBack} onPress={goBackOrHome}>
              <Ionicons name="arrow-back" size={18} color="#fff" />
              <Text style={styles.brandBackText}>{t("common.back")}</Text>
            </Pressable>
            <View style={styles.brandIconCircle}>
              <Ionicons name="leaf" size={44} color="#fff" />
            </View>
            <Text style={styles.brandName}>{t("app.name")}</Text>
            <Text style={styles.brandTagline}>{t("events.subtitle")}</Text>
          </View>
        ) : null}
        <View style={[styles.formColumn, isDesktop && styles.formColumnDesktop]}>
        <View style={[styles.topRow, isDesktop && styles.topRowDesktop]}>
          {!isDesktop ? (
            <Pressable style={styles.closeButton} onPress={goBackOrHome}>
              <Ionicons name="close" size={24} color={theme.text} />
            </Pressable>
          ) : null}
          <HeaderPreferenceButtons />
        </View>

        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Ionicons name="leaf" size={36} color={theme.tint} />
          </View>
          <Text style={styles.logoText}>{t("app.name")}</Text>
        </View>

        <Text style={styles.title}>
          {isLogin ? t("auth.signInTitle") : t("auth.registerTitle")}
        </Text>

        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={theme.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.form}>
          <View>
            <Text style={styles.inputLabel}>{t("auth.emailLabel")}</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={18} color={theme.textSecondary} />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={theme.textSecondary}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
            />
          </View>
          </View>

          {!isLogin && (
            <View>
              <Text style={styles.inputLabel}>{t("auth.namePlaceholder")}</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="id-card-outline" size={18} color={theme.textSecondary} />
              <TextInput
                style={styles.input}
                placeholder={t("auth.namePlaceholder")}
                placeholderTextColor={theme.textSecondary}
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
              />
            </View>
            </View>
          )}

          <View>
            <Text style={styles.inputLabel}>{t("auth.passwordPlaceholder")}</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={18} color={theme.textSecondary} />
            <TextInput
              style={styles.input}
              placeholder={t("auth.passwordPlaceholder")}
              placeholderTextColor={theme.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>
          </View>

          {!isLogin && (
            <View>
              <Text style={styles.inputLabel}>{t("auth.cityPlaceholder")}</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="location-outline" size={18} color={theme.textSecondary} />
              <TextInput
                style={styles.input}
                placeholder={t("auth.cityPlaceholder")}
                placeholderTextColor={theme.textSecondary}
                value={city}
                onChangeText={setCity}
              />
            </View>
            </View>
          )}

          <AnimatedPressable
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.submitButtonText}>
                {isLogin ? t("common.signIn") : t("auth.registerSubmit")}
              </Text>
            )}
          </AnimatedPressable>

          {isDemoMode ? (
            <View style={styles.demoBox}>
              <Text style={styles.demoHint}>{t("auth.demoHint")}</Text>
              <AnimatedPressable
                style={[styles.demoButton, loading && styles.submitButtonDisabled]}
                onPress={() => handleDemoLogin("user")}
                disabled={loading}
              >
                <Text style={styles.demoButtonText}>{t("auth.demoVolunteer")}</Text>
              </AnimatedPressable>
              <AnimatedPressable
                style={[styles.demoButtonOutline, loading && styles.submitButtonDisabled]}
                onPress={() => handleDemoLogin("admin")}
                disabled={loading}
              >
                <Text style={styles.demoButtonOutlineText}>{t("auth.demoAdmin")}</Text>
              </AnimatedPressable>
            </View>
          ) : null}

          <Pressable
            style={styles.switchButton}
            onPress={() => {
              setIsLogin(!isLogin);
              setError("");
              if (isLogin) {
                setFullName("");
              }
            }}
          >
            <Text style={styles.switchText}>
              {isLogin
                ? t("auth.noAccount")
                : t("auth.haveAccount")}
            </Text>
          </Pressable>
        </View>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  scrollContentDesktop: {
    flexDirection: "row",
    paddingHorizontal: 0,
  },
  formColumn: {
    width: "100%",
  },
  formColumnDesktop: {
    width: 480,
    flexShrink: 0,
    paddingHorizontal: 32,
    justifyContent: "center",
  },
  brandPanel: {
    flex: 1,
    backgroundColor: theme.tint,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 48,
  },
  brandIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  brandName: {
    fontSize: 34,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  brandTagline: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.88)",
    lineHeight: 24,
    marginTop: 10,
    textAlign: "center",
    maxWidth: 420,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topRowDesktop: {
    justifyContent: "flex-end",
  },
  brandBack: {
    position: "absolute",
    top: 20,
    left: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  brandBackText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  logoContainer: {
    alignItems: "center",
    marginTop: 20,
    marginBottom: 24,
  },
  logoCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: theme.tint,
    marginTop: 12,
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: theme.text,
    textAlign: "center",
    lineHeight: 30,
    marginBottom: 20,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.dangerLight,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.danger,
    flex: 1,
  },
  form: {
    gap: 12,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: theme.text,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: theme.textSecondary,
    marginBottom: 6,
  },
  submitButton: {
    backgroundColor: theme.tint,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  demoBox: {
    gap: 10,
    marginTop: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.surface,
  },
  demoHint: {
    fontSize: 13,
    lineHeight: 18,
    color: theme.textSecondary,
    fontFamily: "Inter_400Regular",
  },
  demoButton: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: theme.tint,
  },
  demoButtonText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  demoButtonOutline: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.tint,
    backgroundColor: "transparent",
  },
  demoButtonOutlineText: {
    color: theme.tint,
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  switchButton: {
    alignItems: "center",
    paddingVertical: 10,
  },
  switchText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: theme.tint,
    lineHeight: 20,
  },
});
