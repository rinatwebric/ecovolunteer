import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, usePathname } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useAuth } from "@/lib/auth-context";
import type { TranslationKey } from "@/lib/i18n";
import { HeaderPreferenceButtons } from "@/components/PreferencesControls";

interface NavItem {
  href: string;
  match: (pathname: string) => boolean;
  icon: string;
  iconActive: string;
  labelKey: TranslationKey;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    match: (p) => p === "/" || p === "",
    icon: "leaf-outline",
    iconActive: "leaf",
    labelKey: "tab.events",
  },
  {
    href: "/map",
    match: (p) => p.startsWith("/map"),
    icon: "map-outline",
    iconActive: "map",
    labelKey: "tab.map",
  },
  {
    href: "/leaderboard",
    match: (p) => p.startsWith("/leaderboard"),
    icon: "trophy-outline",
    iconActive: "trophy",
    labelKey: "tab.leaderboard",
  },
  {
    href: "/profile",
    match: (p) => p.startsWith("/profile"),
    icon: "person-outline",
    iconActive: "person",
    labelKey: "tab.profile",
  },
];

/**
 * Desktop shell navigation (web >=1024px): brand header, the four tab
 * destinations as a vertical menu, and the single language/theme switch
 * pinned to the bottom. Rendered next to the tab screens; the bottom tab
 * bar is hidden at this width.
 */
export function DesktopSidebar() {
  const { theme, t } = usePreferences();
  const { user } = useAuth();
  const pathname = usePathname();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.sidebar}>
      <View style={styles.brandRow}>
        <View style={styles.brandIcon}>
          <Ionicons name="leaf" size={20} color="#fff" />
        </View>
        <Text style={styles.brandText}>{t("app.name")}</Text>
      </View>

      <View style={styles.nav}>
        {NAV_ITEMS.map((item) => {
          const active = item.match(pathname);
          return (
            <Pressable
              key={item.href}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.navItem, active && styles.navItemActive]}
              onPress={() => router.navigate(item.href as never)}
            >
              <Ionicons
                name={(active ? item.iconActive : item.icon) as never}
                size={20}
                color={active ? theme.tabIconSelected : theme.textSecondary}
              />
              <Text style={[styles.navText, active && styles.navTextActive]}>
                {t(item.labelKey)}
              </Text>
            </Pressable>
          );
        })}

        {user?.isAdmin ? (
          <Pressable
            accessibilityRole="button"
            style={styles.navItem}
            onPress={() => router.push("/admin")}
          >
            <Ionicons name="shield-checkmark-outline" size={20} color={theme.textSecondary} />
            <Text style={styles.navText}>{t("profile.adminPanel")}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.footer}>
        {!user ? (
          <Pressable
            accessibilityRole="button"
            style={styles.signInButton}
            onPress={() => router.push("/auth")}
          >
            <Ionicons name="log-in-outline" size={18} color="#fff" />
            <Text style={styles.signInText}>{t("common.signIn")}</Text>
          </Pressable>
        ) : (
          <Text style={styles.userName} numberOfLines={1}>
            {user.name}
          </Text>
        )}
        <HeaderPreferenceButtons />
      </View>
    </View>
  );
}

const createStyles = (theme: Palette) =>
  StyleSheet.create({
    sidebar: {
      width: 264,
      flexShrink: 0,
      backgroundColor: theme.surface,
      borderRightWidth: 1,
      borderRightColor: theme.border,
      paddingHorizontal: 16,
      paddingVertical: 20,
    },
    brandRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 4,
      marginBottom: 28,
    },
    brandIcon: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: theme.primaryButton,
      alignItems: "center",
      justifyContent: "center",
    },
    brandText: {
      fontSize: 18,
      fontFamily: "Inter_700Bold",
      color: theme.tabIconSelected,
    },
    nav: {
      gap: 4,
    },
    navItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      height: 46,
      paddingHorizontal: 12,
      borderRadius: 12,
    },
    navItemActive: {
      backgroundColor: theme.tintLight,
    },
    navText: {
      fontSize: 15,
      fontFamily: "Inter_500Medium",
      color: theme.textSecondary,
    },
    navTextActive: {
      color: theme.tabIconSelected,
      fontFamily: "Inter_600SemiBold",
    },
    footer: {
      marginTop: "auto",
      gap: 14,
      paddingHorizontal: 4,
    },
    signInButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 44,
      borderRadius: 12,
      backgroundColor: theme.primaryButton,
    },
    signInText: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
    userName: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: theme.text,
    },
  });
