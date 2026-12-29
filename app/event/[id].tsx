import React, { useCallback, useState, useMemo } from "react";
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
import { useFocusEffect } from "@react-navigation/native";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { Enter } from "@/components/Enter";

const CATEGORY_ICONS: Record<string, string> = {
  cleanup: "trash-outline",
  planting: "leaf-outline",
  recycling: "refresh-outline",
  education: "book-outline",
  wildlife: "paw-outline",
  water: "water-outline",
  default: "earth-outline",
};

const CATEGORY_LABELS: Record<string, string> = {
  cleanup: "Уборка",
  planting: "Посадка",
  recycling: "Переработка",
  education: "Образование",
  wildlife: "Дикая природа",
  water: "Вода",
  default: "Другое",
};

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [creatingDefaultTask, setCreatingDefaultTask] = useState(false);
  const [actionError, setActionError] = useState("");

  const {
    data: event,
    isLoading,
    isError: eventIsError,
    error: eventError,
    refetch: refetchEvent,
  } = useQuery({
    queryKey: ["event", id],
    queryFn: () => api.getEvent(id!),
    enabled: !!id,
  });

  const { data: tasks, refetch: refetchTasks } = useQuery({
    queryKey: ["event-tasks", id],
    queryFn: () => api.getEventTasks(id!),
    enabled: !!id,
  });

  const { data: participants, refetch: refetchParticipants } = useQuery({
    queryKey: ["participants", id],
    queryFn: () => api.getParticipants(id!),
    enabled: !!id,
  });

  const { data: myParticipation, refetch: refetchParticipation } = useQuery({
    queryKey: ["my-participation", id],
    queryFn: () => api.getMyParticipation(id!),
    enabled: !!id && !!user,
  });

  const { data: myReports, refetch: refetchReports } = useQuery({
    queryKey: ["my-reports-event", id],
    queryFn: () => api.getMyReportsForEvent(id!),
    enabled: !!id && !!user,
  });

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      refetchEvent();
      refetchTasks();
      refetchParticipants();
      if (user) {
        refetchParticipation();
        refetchReports();
      }
    }, [id, user, refetchEvent, refetchTasks, refetchParticipants, refetchParticipation, refetchReports])
  );


  const joinMutation = useMutation({
    mutationFn: () => api.joinEvent(id!),
    onSuccess: () => {
      setActionError("");
      qc.invalidateQueries({ queryKey: ["my-participation", id] });
      qc.invalidateQueries({ queryKey: ["participants", id] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Не удалось присоединиться к событию");
    },
  });

  const leaveMutation = useMutation({
    mutationFn: () => api.leaveEvent(id!),
    onSuccess: () => {
      setActionError("");
      qc.invalidateQueries({ queryKey: ["my-participation", id] });

      qc.invalidateQueries({ queryKey: ["participants", id] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Не удалось покинуть событие");
    },
  });
  const handleCreateDefaultTask = async () => {
    if (!user?.isAdmin) return;
    setCreatingDefaultTask(true);
    try {
      await api.adminCreateTask({
        eventId: id!,
        title: "Отчет об участии",
        description: "Сделайте фото и коротко опишите, что было сделано.",
        points: 10,
      });
      qc.invalidateQueries({ queryKey: ["event-tasks", id] });
    } catch (err: any) {
      Alert.alert("Ошибка", err?.message || "Не удалось создать задание");
    }
    setCreatingDefaultTask(false);
  };


  const isJoined =
    myParticipation && myParticipation.status === "joined";
  const reportsByTaskId = useMemo(() => {
    const map = new Map<string, any>();
    (myReports || []).forEach((report: any) => {
      map.set(report.taskId, report);
    });
    return map;
  }, [myReports]);

  const topInset = Platform.OS === "web" ? 0 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  if (isLoading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={Colors.light.tint} />
      </View>
    );
  }

  if (eventIsError) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>
          Не удалось загрузить событие
          {eventError instanceof Error ? `: ${eventError.message}` : ""}
        </Text>
        <Pressable style={styles.retryButton} onPress={() => refetchEvent()}>
          <Text style={styles.retryButtonText}>Повторить</Text>
        </Pressable>
      </View>
    );
  }

  if (!event) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>Событие не найдено</Text>
      </View>
    );
  }

  const iconName =
    CATEGORY_ICONS[event.category] || CATEGORY_ICONS.default;
  const categoryLabel =
    CATEGORY_LABELS[event.category] || CATEGORY_LABELS.default;
  const startDate = new Date(event.startAt);
  const endDate = new Date(event.endAt);
  const isPast = endDate.getTime() < Date.now();

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: topInset }]}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          Детали события
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 80 }]}
      >
        <Enter>
        <View style={styles.heroSection}>
          <View style={styles.heroIcon}>
            <Ionicons name={iconName as any} size={40} color={Colors.light.tint} />
          </View>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{categoryLabel}</Text>
          </View>
        </View>
        </Enter>

        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.description}>{event.description}</Text>

        {actionError ? (
          <View style={styles.actionErrorBox}>
            <Ionicons name="alert-circle-outline" size={16} color={Colors.light.danger} />
            <Text style={styles.actionErrorText}>{actionError}</Text>
          </View>
        ) : null}

        <View style={styles.infoGrid}>
          <View style={styles.infoItem}>
            <View style={styles.infoIcon}>
              <Ionicons name="calendar-outline" size={18} color={Colors.light.tint} />
            </View>
            <View>
              <Text style={styles.infoLabel}>Дата</Text>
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
              <Text style={styles.infoLabel}>Время</Text>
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
              <Text style={styles.infoLabel}>Место</Text>
              <Text style={styles.infoValue}>{event.address}</Text>
            </View>
          </View>
          )}

          <View style={styles.infoItem}>
            <View style={styles.infoIcon}>
              <Ionicons name="people-outline" size={18} color={Colors.light.tint} />
            </View>
            <View>
              <Text style={styles.infoLabel}>Участники</Text>
              <Text style={styles.infoValue}>
                {participants ? participants.length : 0} участников
              </Text>
            </View>
          </View>
        </View>

        {participants && participants.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Участники</Text>
            <View style={styles.participantsWrap}>
              {participants
                .filter((p: any) => p.name)
                .map((p: any) => (
                  <View key={p.id} style={styles.participantChip}>
                    <View style={styles.participantAvatar}>
                      <Text style={styles.participantInitial}>
                        {String(p.name).trim().charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.participantName}>{p.name}</Text>
                  </View>
                ))}
            </View>
          </View>
        ) : null}

        {tasks && (
          <Enter delay={70}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Задания</Text>
            {tasks.length === 0 ? (
              <View style={styles.emptyTasks}>
                <Ionicons name="list-outline" size={36} color={Colors.light.tabIconDefault} />
                <Text style={styles.emptyTasksTitle}>Заданий пока нет</Text>
                <Text style={styles.emptyTasksSubtitle}>
                  Организатор еще не добавил задания для этого события.
                </Text>
                {user?.isAdmin && (
                  <Pressable
                    style={[styles.createTaskButton, creatingDefaultTask && styles.createTaskButtonDisabled]}
                    onPress={handleCreateDefaultTask}
                    disabled={creatingDefaultTask}
                  >
                    {creatingDefaultTask ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Ionicons name="add" size={18} color="#fff" />
                        <Text style={styles.createTaskButtonText}>Создать задание</Text>
                      </>
                    )}
                  </Pressable>
                )}
              </View>
            ) : (
              <>
                {!isJoined && (
                  <View style={styles.joinHint}>
                    <Ionicons name="information-circle-outline" size={16} color={Colors.light.textSecondary} />
                    <Text style={styles.joinHintText}>
                      {isPast ? "Событие завершено. Участие недоступно." : "Чтобы отправить отчет, нажмите «Участвовать»"}
                    </Text>
                  </View>
                )}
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
                {isJoined &&
                  (!reportsByTaskId.has(task.id) ||
                    reportsByTaskId.get(task.id)?.moderationStatus === "rejected") && (
                  <AnimatedPressable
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
                    <Text style={styles.reportButtonText}>
                      {reportsByTaskId.get(task.id)?.moderationStatus === "rejected"
                        ? "Отправить заново"
                        : "Отправить отчет"}
                    </Text>
                  </AnimatedPressable>
                )}
                {isJoined &&
                  reportsByTaskId.has(task.id) &&
                  reportsByTaskId.get(task.id)?.moderationStatus !== "rejected" && (
                    <View style={styles.reportedBadge}>
                      <Ionicons name="checkmark-circle" size={16} color={Colors.light.success} />
                      <Text style={styles.reportedText}>
                        {reportsByTaskId.get(task.id)?.moderationStatus === "approved"
                          ? "Отчет одобрен"
                          : "Отчет отправлен"}
                      </Text>
                    </View>
                  )}
              </View>
            ))}
          </>
            )}
          </View>
          </Enter>
        )}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: bottomInset + 8 }]}>
        {!user ? (
          isPast ? (
            <View style={[styles.joinButton, styles.joinButtonDisabled]}>
              <Text style={styles.joinButtonText}>Событие завершено</Text>
            </View>
          ) : (
            <AnimatedPressable
              style={styles.joinButton}
              onPress={() => router.push("/auth")}
            >
              <Text style={styles.joinButtonText}>Войти, чтобы участвовать</Text>
            </AnimatedPressable>
          )
        ) : isJoined ? (
          <AnimatedPressable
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
                  Покинуть событие
                </Text>
              </>
            )}
          </AnimatedPressable>
        ) : isPast ? (
          <View style={[styles.joinButton, styles.joinButtonDisabled]}>
            <Text style={styles.joinButtonText}>Событие завершено</Text>
          </View>
        ) : (
          <AnimatedPressable
            style={styles.joinButton}
            onPress={() => joinMutation.mutate()}
            disabled={joinMutation.isPending}
          >
            {joinMutation.isPending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="hand-left-outline" size={18} color="#fff" />
                <Text style={styles.joinButtonText}>Участвовать</Text>
              </>
            )}
          </AnimatedPressable>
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
    textAlign: "center",
    paddingHorizontal: 24,
  },
  retryButton: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.light.tint,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  actionErrorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.dangerLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  actionErrorText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.danger,
  },
  participantsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  participantChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.surface,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: 999,
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 4,
  },
  participantAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.light.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  participantInitial: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: Colors.light.tint,
  },
  participantName: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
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
  emptyTasks: {
    alignItems: "center",
    paddingVertical: 16,
    gap: 6,
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  emptyTasksTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  emptyTasksSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    paddingHorizontal: 16,
  },
  createTaskButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.light.tint,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 6,
  },
  createTaskButtonDisabled: {
    opacity: 0.7,
  },
  createTaskButtonText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  joinHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.surfaceSecondary,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  joinHintText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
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
  reportedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: Colors.light.successLight,
  },
  reportedText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.success,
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
  joinButtonDisabled: {
    opacity: 0.6,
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
