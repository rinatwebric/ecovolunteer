import React, { useState } from "react";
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
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { isDemoMode } from "@/lib/data-mode";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { DEMO_ACCOUNTS } from "@/lib/demo/session";

export default function AuthScreen() {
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
      setError("Пожалуйста, заполните все обязательные поля");
      return;
    }
    if (!isLogin && !fullName.trim()) {
      setError("Пожалуйста, укажите имя и фамилию");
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
      setError(err.message || "Что-то пошло не так");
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
      setError(err.message || "Не удалось войти в демо-режим");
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
          { paddingTop: topInset + 16, paddingBottom: bottomInset + 16 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable style={styles.closeButton} onPress={goBackOrHome}>
          <Ionicons name="close" size={24} color={Colors.light.text} />
        </Pressable>

        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Ionicons name="leaf" size={36} color={Colors.light.tint} />
          </View>
          <Text style={styles.logoText}>Эковолонтер</Text>
        </View>

        <Text style={styles.title}>
          {isLogin ? "Вход" : "Регистрация"}
        </Text>

        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={Colors.light.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={18} color={Colors.light.textSecondary} />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={Colors.light.textSecondary}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
            />
          </View>

          {!isLogin && (
            <View style={styles.inputContainer}>
              <Ionicons name="id-card-outline" size={18} color={Colors.light.textSecondary} />
              <TextInput
                style={styles.input}
                placeholder="Имя и фамилия"
                placeholderTextColor={Colors.light.textSecondary}
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={18} color={Colors.light.textSecondary} />
            <TextInput
              style={styles.input}
              placeholder="Пароль"
              placeholderTextColor={Colors.light.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          {!isLogin && (
            <View style={styles.inputContainer}>
              <Ionicons name="location-outline" size={18} color={Colors.light.textSecondary} />
              <TextInput
                style={styles.input}
                placeholder="Город (необязательно)"
                placeholderTextColor={Colors.light.textSecondary}
                value={city}
                onChangeText={setCity}
              />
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
                {isLogin ? "Войти" : "Зарегистрироваться"}
              </Text>
            )}
          </AnimatedPressable>

          {isDemoMode ? (
            <View style={styles.demoBox}>
              <Text style={styles.demoHint}>
                Демо-режим: данные хранятся локально и сбрасываются при перезагрузке. Вход
                волонтёра: {DEMO_ACCOUNTS.volunteer.email} / {DEMO_ACCOUNTS.volunteer.password}.
                Админ: {DEMO_ACCOUNTS.admin.email} / {DEMO_ACCOUNTS.admin.password}.
              </Text>
              <AnimatedPressable
                style={[styles.demoButton, loading && styles.submitButtonDisabled]}
                onPress={() => handleDemoLogin("user")}
                disabled={loading}
              >
                <Text style={styles.demoButtonText}>Войти как демо-волонтёр</Text>
              </AnimatedPressable>
              <AnimatedPressable
                style={[styles.demoButtonOutline, loading && styles.submitButtonDisabled]}
                onPress={() => handleDemoLogin("admin")}
                disabled={loading}
              >
                <Text style={styles.demoButtonOutlineText}>Войти как админ</Text>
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
                ? "Нет аккаунта? Зарегистрируйтесь"
                : "Уже есть аккаунт? Войдите"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  closeButton: {
    alignSelf: "flex-end",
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
    backgroundColor: Colors.light.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.light.tint,
    marginTop: 12,
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    textAlign: "center",
    lineHeight: 30,
    marginBottom: 20,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.dangerLight,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.danger,
    flex: 1,
  },
  form: {
    gap: 12,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
  },
  submitButton: {
    backgroundColor: Colors.light.tint,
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
    borderColor: Colors.light.border,
    backgroundColor: Colors.light.surface,
  },
  demoHint: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.light.textSecondary,
    fontFamily: "Inter_400Regular",
  },
  demoButton: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.light.tint,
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
    borderColor: Colors.light.tint,
    backgroundColor: "transparent",
  },
  demoButtonOutlineText: {
    color: Colors.light.tint,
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
    color: Colors.light.tint,
    lineHeight: 20,
  },
});
