import React from "react";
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
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function AdminScreen() {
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
          <Ionicons name="arrow-back" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>Админ-панель</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomInset + 20 },
        ]}
      >
        <Pressable
          style={styles.menuItem}
          onPress={() =>
            router.push({
              pathname: "/admin/event-form",
              params: {},
            })
          }
        >
          <View style={[styles.menuIcon, { backgroundColor: Colors.light.tintLight }]}>
            <Ionicons name="add-circle-outline" size={22} color={Colors.light.tint} />
          </View>
          <View style={styles.menuContent}>
            <Text style={styles.menuTitle}>Создать событие</Text>
            <Text style={styles.menuSubtitle}>Добавить новое эко-событие</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.light.tabIconDefault} />
        </Pressable>

        <Pressable
          style={styles.menuItem}
          onPress={() => router.push("/admin/reports")}
        >
          <View style={[styles.menuIcon, { backgroundColor: Colors.light.warningLight }]}>
            <Ionicons name="document-text-outline" size={22} color={Colors.light.warning} />
          </View>
          <View style={styles.menuContent}>
            <Text style={styles.menuTitle}>Проверка отчётов</Text>
            <Text style={styles.menuSubtitle}>
              На проверке: {pendingCount}
            </Text>
          </View>
          {pendingCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{pendingCount}</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={20} color={Colors.light.tabIconDefault} />
        </Pressable>

        {events && events.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Управление событиями</Text>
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
                    {new Date(event.startAt).toLocaleDateString("ru-RU")}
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
                  <Ionicons name="list-outline" size={16} color={Colors.light.tint} />
                  <Text style={styles.tasksButtonText}>Задания</Text>
                </Pressable>
                <Ionicons name="chevron-forward" size={18} color={Colors.light.tabIconDefault} />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: Colors.light.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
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
    color: Colors.light.text,
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.light.border,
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
    color: Colors.light.text,
  },
  menuSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  badge: {
    backgroundColor: Colors.light.danger,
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
    color: Colors.light.text,
    marginBottom: 10,
  },
  eventItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  eventItemContent: {
    flex: 1,
  },
  eventItemTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  eventItemDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  tasksButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.light.tintLight,
    marginRight: 8,
  },
  tasksButtonText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.light.tint,
  },
});
