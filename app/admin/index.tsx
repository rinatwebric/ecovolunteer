import React, { useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function AdminScreen() {
  const { theme, t, locale } = usePreferences();
  const { isDesktop } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme, isDesktop), [theme, isDesktop]);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const { data: pendingReports } = useQuery({
    queryKey: ["admin-pending-reports"],
    queryFn: () => api.adminGetReports("pending"),
    enabled: !!user?.isAdmin,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnReconnect: true,
  });

  const { data: events } = useQuery({
    queryKey: ["events"],
    queryFn: () => api.getEvents(),
    enabled: !!user?.isAdmin,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnReconnect: true,
  });

  const topInset = Platform.OS === "web" ? 0 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const pendingCount = pendingReports?.length || 0;

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/profile");
    }
  };

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>{t("profile.adminPanel")}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomInset + 20 },
        ]}
      >
        <View style={styles.menuRow}>
        <Pressable
          style={styles.menuItem}
          onPress={() =>
            router.push({
              pathname: "/admin/event-form",
              params: {},
            })
          }
        >
          <View style={[styles.menuIcon, { backgroundColor: theme.tintLight }]}>
            <Ionicons name="add-circle-outline" size={22} color={theme.tint} />
          </View>
          <View style={styles.menuContent}>
            <Text style={styles.menuTitle}>{t("form.createEvent")}</Text>
            <Text style={styles.menuSubtitle}>{t("admin.createEventSubtitle")}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={theme.tabIconDefault} />
        </Pressable>

        <Pressable
          style={styles.menuItem}
          onPress={() => router.push("/admin/reports")}
        >
          <View style={[styles.menuIcon, { backgroundColor: theme.warningLight }]}>
            <Ionicons name="document-text-outline" size={22} color={theme.warning} />
          </View>
          <View style={styles.menuContent}>
            <Text style={styles.menuTitle}>{t("admin.reviewReports")}</Text>
            <Text style={styles.menuSubtitle}>
              {t("admin.pendingCount", { count: pendingCount })}
            </Text>
          </View>
          {pendingCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{pendingCount}</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={20} color={theme.tabIconDefault} />
        </Pressable>
        </View>

        {events && events.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("admin.manageEvents")}</Text>
            {events.map((event: any) => (
              <Pressable
                key={event.id}
                style={styles.eventItem}
                onPress={() =>
                  router.push({
                    pathname: "/admin/event-form",
                    params: { eventId: event.id },
                  })
                }
              >
                <View style={styles.eventItemContent}>
                  <Text style={styles.eventItemTitle} numberOfLines={1}>
                    {event.title}
                  </Text>
                  <Text style={styles.eventItemDate}>
                    {new Date(event.startAt).toLocaleDateString(locale)}
                  </Text>
                </View>
                <Pressable
                  style={styles.tasksButton}
                  onPress={() =>
                    router.push({
                      pathname: "/admin/task-form",
                      params: { eventId: event.id, eventTitle: event.title },
                    })
                  }
                >
                  <Ionicons name="list-outline" size={16} color={theme.tint} />
                  <Text style={styles.tasksButtonText}>{t("admin.tasks")}</Text>
                </Pressable>
                <Ionicons name="chevron-forward" size={18} color={theme.tabIconDefault} />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Palette, isDesktop: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  topBarTitle: {
    flex: 1,
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    ...(isDesktop ? { width: "100%", maxWidth: 1080, alignSelf: "center" as const } : {}),
  },
  menuItem: {
    ...(isDesktop ? { flexBasis: "48%", flexGrow: 1 } : {}),
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.border,
  },
  menuRow: {
    ...(isDesktop ? { flexDirection: "row" as const, gap: 12 } : {}),
  },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
  },
  menuSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 2,
  },
  badge: {
    backgroundColor: theme.danger,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    marginRight: 6,
  },
  badgeText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  section: {
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
    marginBottom: 10,
  },
  eventItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.border,
  },
  eventItemContent: {
    flex: 1,
  },
  eventItemTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
  },
  eventItemDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 2,
  },
  tasksButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: theme.tintLight,
    marginRight: 8,
  },
  tasksButtonText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: theme.tint,
  },
});
