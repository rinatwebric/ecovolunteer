import React from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Platform,
  Alert,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const CATEGORY_ICONS: Record<string, string> = {
  cleanup: "trash-outline",
  planting: "leaf-outline",
  recycling: "refresh-outline",
  education: "book-outline",
  wildlife: "paw-outline",
  water: "water-outline",
  default: "earth-outline",
};

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: event, isLoading } = useQuery({
    queryKey: ["event", id],
    queryFn: () => api.getEvent(id!),
    enabled: !!id,
  });

  const { data: tasks } = useQuery({
    queryKey: ["event-tasks", id],
    queryFn: () => api.getEventTasks(id!),
    enabled: !!id,
  });

  const { data: participants } = useQuery({
    queryKey: ["participants", id],
    queryFn: () => api.getParticipants(id!),
    enabled: !!id,
  });

  const { data: myParticipation } = useQuery({
    queryKey: ["my-participation", id],
    queryFn: () => api.getMyParticipation(id!),
    enabled: !!id && !!user,
  });

  const joinMutation = useMutation({
    mutationFn: () => api.joinEvent(id!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-participation", id] });
      qc.invalidateQueries({ queryKey: ["participants", id] });
    },
  });

  const leaveMutation = useMutation({
    mutationFn: () => api.leaveEvent(id!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-participation", id] });
      qc.invalidateQueries({ queryKey: ["participants", id] });
    },
  });

  const isJoined =
    myParticipation && myParticipation.status === "joined";

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  if (isLoading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={Colors.light.tint} />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>Event not found</Text>
      </View>
    );
  }

  const iconName =
    CATEGORY_ICONS[event.category] || CATEGORY_ICONS.default;
  const startDate = new Date(event.startAt);
  const endDate = new Date(event.endAt);

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: topInset }]}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          Event Details
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 80 }]}
      >
        <View style={styles.heroSection}>
          <View style={styles.heroIcon}>
            <Ionicons name={iconName as any} size={40} color={Colors.light.tint} />
          </View>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{event.category}</Text>
          </View>
        </View>

        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.description}>{event.description}</Text>

        <View style={styles.infoGrid}>
          <View style={styles.infoItem}>
            <View style={styles.infoIcon}>
              <Ionicons name="calendar-outline" size={18} color={Colors.light.tint} />
            </View>
            <View>
              <Text style={styles.infoLabel}>Date</Text>
              <Text style={styles.infoValue}>
                {startDate.toLocaleDateString("ru-RU", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </Text>
            </View>
          </View>

          <View style={styles.infoItem}>
            <View style={styles.infoIcon}>
              <Ionicons name="time-outline" size={18} color={Colors.light.tint} />
            </View>
            <View>
              <Text style={styles.infoLabel}>Time</Text>
              <Text style={styles.infoValue}>
                {startDate.toLocaleTimeString("ru-RU", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                -{" "}
                {endDate.toLocaleTimeString("ru-RU", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>
          </View>

          {event.address && (
            <View style={styles.infoItem}>
              <View style={styles.infoIcon}>
                <Ionicons name="location-outline" size={18} color={Colors.light.tint} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Location</Text>
                <Text style={styles.infoValue}>{event.address}</Text>
              </View>
            </View>
          )}

          <View style={styles.infoItem}>
            <View style={styles.infoIcon}>
              <Ionicons name="people-outline" size={18} color={Colors.light.tint} />
            </View>
            <View>
              <Text style={styles.infoLabel}>Participants</Text>
              <Text style={styles.infoValue}>
                {participants ? participants.length : 0} joined
              </Text>
            </View>
          </View>
        </View>

        {tasks && tasks.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Tasks</Text>
            {tasks.map((task: any) => (
              <View key={task.id} style={styles.taskCard}>
                <View style={styles.taskHeader}>
                  <View style={styles.taskIconContainer}>
                    <Ionicons name="checkbox-outline" size={18} color={Colors.light.tint} />
                  </View>
                  <View style={styles.taskContent}>
                    <Text style={styles.taskTitle}>{task.title}</Text>
                    <Text style={styles.taskDescription} numberOfLines={2}>
                      {task.description}
                    </Text>
                  </View>
                  <View style={styles.taskPointsBadge}>
                    <Ionicons name="star" size={12} color={Colors.light.accent} />
                    <Text style={styles.taskPointsText}>{task.points}</Text>
                  </View>
                </View>
                {isJoined && (
                  <Pressable
                    style={styles.reportButton}
                    onPress={() => {
                      if (!user) {
                        router.push("/auth");
                        return;
                      }
                      router.push(`/report/${event.id}/${task.id}`);
                    }}
                  >
                    <Ionicons name="document-text-outline" size={16} color={Colors.light.tint} />
                    <Text style={styles.reportButtonText}>Submit Report</Text>
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: bottomInset + 8 }]}>
        {!user ? (
          <Pressable
            style={styles.joinButton}
            onPress={() => router.push("/auth")}
          >
            <Text style={styles.joinButtonText}>Sign In to Join</Text>
          </Pressable>
        ) : isJoined ? (
          <Pressable
            style={[styles.joinButton, styles.leaveButton]}
            onPress={() => leaveMutation.mutate()}
            disabled={leaveMutation.isPending}
          >
            {leaveMutation.isPending ? (
              <ActivityIndicator size="small" color={Colors.light.danger} />
            ) : (
              <>
                <Ionicons name="exit-outline" size={18} color={Colors.light.danger} />
                <Text style={[styles.joinButtonText, styles.leaveButtonText]}>
                  Leave Event
                </Text>
              </>
            )}
          </Pressable>
        ) : (
          <Pressable
            style={styles.joinButton}
            onPress={() => joinMutation.mutate()}
            disabled={joinMutation.isPending}
          >
            {joinMutation.isPending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="hand-left-outline" size={18} color="#fff" />
                <Text style={styles.joinButtonText}>Join Event</Text>
              </>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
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
  },
  heroSection: {
    alignItems: "center",
    paddingVertical: 24,
  },
  heroIcon: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: Colors.light.tintLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  categoryBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.light.tintLight,
  },
  categoryText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.tint,
    textTransform: "capitalize",
  },
  title: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    textAlign: "center",
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 20,
  },
  infoGrid: {
    gap: 10,
    marginBottom: 20,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.light.border,
    gap: 10,
  },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.light.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  infoLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  infoValue: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginBottom: 10,
  },
  taskCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  taskHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  taskIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.light.tintLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  taskDescription: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  taskPointsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.light.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  taskPointsText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.warning,
  },
  reportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: Colors.light.tintLight,
  },
  reportButtonText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.tint,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: Colors.light.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
  },
  joinButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.light.tint,
    borderRadius: 12,
    paddingVertical: 14,
  },
  joinButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  leaveButton: {
    backgroundColor: Colors.light.dangerLight,
  },
  leaveButtonText: {
    color: Colors.light.danger,
  },
});
