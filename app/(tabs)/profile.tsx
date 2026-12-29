import React, { useMemo, useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Platform,
  TextInput,
  Alert,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { AnimatedPressable } from "@/components/AnimatedPressable";

const STATUS_COLORS: Record<string, string> = {
  pending: Colors.light.pending,
  approved: Colors.light.approved,
  rejected: Colors.light.rejected,
};

const STATUS_LABELS: Record<string, string> = {
  pending: "На проверке",
  approved: "Одобрено",
  rejected: "Отклонено",
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, refreshUser, isLoading: authLoading } = useAuth();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editCity, setEditCity] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: reports, isLoading: reportsLoading, refetch: refetchReports } = useQuery({
    queryKey: ["my-reports"],
    queryFn: () => api.getMyReports(),
    enabled: !!user,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });

  useFocusEffect(
    useCallback(() => {
      if (user) {
        refetchReports();
        refreshUser();
      }
    }, [user, refetchReports, refreshUser])
  );

  const achievements = useMemo(() => {
    if (!user) return [];
    const reportCount = reports?.length ?? 0;
    const approvedCount =
      reports?.filter((r: any) => r.moderationStatus === "approved").length ?? 0;
    const pointsTotal = user.pointsTotal ?? 0;

    const list = [
      {
        id: "first_report",
        title: "Первый отчёт",
        description: "Отправьте первый отчёт",
        icon: "document-text-outline",
        value: reportCount,
        target: 1,
      },
      {
        id: "first_approval",
        title: "Проверенный волонтёр",
        description: "Получите первый одобренный отчёт",
        icon: "checkmark-circle-outline",
        value: approvedCount,
        target: 1,
      },
      {
        id: "five_approvals",
        title: "Участник",
        description: "Получите 5 одобренных отчётов",
        icon: "leaf-outline",
        value: approvedCount,
        target: 5,
      },
      {
        id: "ten_approvals",
        title: "Эко-герой",
        description: "Получите 10 одобренных отчётов",
        icon: "sparkles-outline",
        value: approvedCount,
        target: 10,
      },
      {
        id: "100_points",
        title: "Сборщик баллов",
        description: "Наберите 100 баллов",
        icon: "star-outline",
        value: pointsTotal,
        target: 100,
      },
      {
        id: "500_points",
        title: "Создатель перемен",
        description: "Наберите 500 баллов",
        icon: "trophy-outline",
        value: pointsTotal,
        target: 500,
      },
      {
        id: "1000_points",
        title: "Зелёная легенда",
        description: "Наберите 1000 баллов",
        icon: "medal-outline",
        value: pointsTotal,
        target: 1000,
      },
    ];

    return list.map((item) => ({
      ...item,
      progress: Math.min(item.value, item.target),
      unlocked: item.value >= item.target,
    }));
  }, [reports, user]);

  const unlockedCount = achievements.filter((item) => item.unlocked).length;

  const topInset = Platform.OS === "web" ? 0 : insets.top;

  if (authLoading) {
    return (
      <View style={[styles.container, styles.authLoading, { paddingTop: topInset }]}>
        <ActivityIndicator size="large" color={Colors.light.tint} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: topInset }]}>
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <View style={styles.logoCircle}>
              <Ionicons name="leaf" size={20} color={Colors.light.tint} />
            </View>
            <Text style={styles.logoText}>Эковолонтер</Text>
          </View>
          <Text style={styles.headerTitle}>Профиль</Text>
        </View>
        <View style={styles.authPrompt}>
          <Ionicons name="person-circle-outline" size={64} color={Colors.light.tabIconDefault} />
          <Text style={styles.authTitle}>Войдите, чтобы продолжить</Text>
          <Text style={styles.authSubtitle}>
            Отслеживайте свой прогресс эковолонтёра
          </Text>
          <Pressable
            style={styles.authButton}
            onPress={() => router.push("/auth")}
          >
            <Text style={styles.authButtonText}>Войти</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const handlePickAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        await api.uploadAvatar(uri);
        await refreshUser();
      }
    } catch (err: any) {
      Alert.alert("Ошибка", err?.message || "Не удалось загрузить фото. Попробуйте ещё раз");
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await api.updateProfile({ name: editName, city: editCity });
      await refreshUser();
      setEditing(false);
    } catch {
      Alert.alert("Ошибка", "Не удалось обновить профиль");
    }
    setSaving(false);
  };

  const startEditing = () => {
    setEditName(user.name);
    setEditCity(user.city || "");
    setEditing(true);
  };

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Ionicons name="leaf" size={20} color={Colors.light.tint} />
          </View>
          <Text style={styles.logoText}>Эковолонтер</Text>
        </View>
        <Text style={styles.headerTitle}>Профиль</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.profileHeader}>
          <Pressable onPress={handlePickAvatar} style={styles.avatarContainer}>
            {user.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={36} color={Colors.light.textSecondary} />
              </View>
            )}
            <View style={styles.avatarEditBadge}>
              <Ionicons name="camera" size={12} color="#fff" />
            </View>
          </Pressable>

          {editing ? (
            <View style={styles.editForm}>
              <TextInput
                style={styles.editInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Имя"
                placeholderTextColor={Colors.light.textSecondary}
              />
              <TextInput
                style={styles.editInput}
                value={editCity}
                onChangeText={setEditCity}
                placeholder="Город"
                placeholderTextColor={Colors.light.textSecondary}
              />
              <View style={styles.editActions}>
                <Pressable
                  style={styles.editCancelButton}
                  onPress={() => setEditing(false)}
                >
                  <Ionicons name="close" size={20} color={Colors.light.textSecondary} />
                </Pressable>
                <Pressable
                  style={styles.editSaveButton}
                  onPress={handleSaveProfile}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="checkmark" size={20} color="#fff" />
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.profileName}>{user.name}</Text>
              {user.city && (
                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={14} color={Colors.light.textSecondary} />
                  <Text style={styles.profileCity}>{user.city}</Text>
                </View>
              )}
              <Pressable style={styles.editProfileButton} onPress={startEditing}>
                <Ionicons name="create-outline" size={16} color={Colors.light.tint} />
                <Text style={styles.editProfileText}>Редактировать профиль</Text>
              </Pressable>
            </>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Ionicons name="star" size={20} color={Colors.light.accent} />
            <AnimatedNumber value={user.pointsTotal} style={styles.statValue} />
            <Text style={styles.statLabel}>Всего</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="calendar" size={20} color={Colors.light.tint} />
            <AnimatedNumber value={user.pointsWeek} style={styles.statValue} />
            <Text style={styles.statLabel}>На этой неделе</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="trending-up" size={20} color={Colors.light.success} />
            <AnimatedNumber value={user.pointsMonth} style={styles.statValue} />
            <Text style={styles.statLabel}>В этом месяце</Text>
          </View>
        </View>

        {user.isAdmin && (
          <AnimatedPressable
            style={styles.adminButton}
            onPress={() => router.push("/admin")}
          >
            <Ionicons name="shield-checkmark" size={20} color="#fff" />
            <Text style={styles.adminButtonText}>Админ-панель</Text>
            <Ionicons name="chevron-forward" size={18} color="#fff" />
          </AnimatedPressable>
        )}

        <View style={styles.section}>
          <View style={styles.achievementsHeader}>
            <Text style={styles.sectionTitle}>Достижения</Text>
            <View style={styles.achievementsCount}>
              <Ionicons name="ribbon-outline" size={14} color={Colors.light.textSecondary} />
              <Text style={styles.achievementsCountText}>
                {unlockedCount}/{achievements.length}
              </Text>
            </View>
          </View>
          <View style={styles.achievementsList}>
            {achievements.map((item) => {
              const progressPct =
                item.target > 0 ? Math.min(1, item.progress / item.target) : 0;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.achievementCard,
                    item.unlocked && styles.achievementCardUnlocked,
                  ]}
                >
                  <View
                    style={[
                      styles.achievementIconWrap,
                      item.unlocked && styles.achievementIconWrapUnlocked,
                    ]}
                  >
                    <Ionicons
                      name={item.icon as any}
                      size={18}
                      color={item.unlocked ? "#fff" : Colors.light.textSecondary}
                    />
                  </View>
                  <View style={styles.achievementBody}>
                    <Text style={styles.achievementTitle}>{item.title}</Text>
                    <Text style={styles.achievementDesc}>{item.description}</Text>
                    <View style={styles.achievementProgress}>
                      <View
                        style={[
                          styles.achievementProgressFill,
                          { width: `${progressPct * 100}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.achievementProgressText}>
                      {item.progress}/{item.target}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Мои отчёты</Text>
          {reportsLoading ? (
            <ActivityIndicator
              size="small"
              color={Colors.light.tint}
              style={{ marginTop: 20 }}
            />
          ) : !reports || reports.length === 0 ? (
            <View style={styles.emptyReports}>
              <Ionicons name="document-text-outline" size={36} color={Colors.light.tabIconDefault} />
              <Text style={styles.emptyText}>Отчётов пока нет</Text>
            </View>
          ) : (
            reports.map((r: any) => (
              <View key={r.id} style={styles.reportCard}>
                <View style={styles.reportHeader}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor:
                          STATUS_COLORS[r.moderationStatus] || Colors.light.textSecondary,
                      },
                    ]}
                  />
                  <Text style={styles.reportStatus}>
                    {STATUS_LABELS[r.moderationStatus] || r.moderationStatus}
                  </Text>
                  {r.pointsAwarded != null && r.pointsAwarded > 0 && (
                    <View style={styles.reportPoints}>
                      <Ionicons name="star" size={12} color={Colors.light.accent} />
                      <Text style={styles.reportPointsText}>+{r.pointsAwarded}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.reportEventTitle}>{r.eventTitle}</Text>
                <Text style={styles.reportTaskTitle}>{r.taskTitle}</Text>
                {r.comment ? (
                  <Text style={styles.reportComment} numberOfLines={2}>
                    {r.comment}
                  </Text>
                ) : null}
                {r.moderationReason ? (
                  <Text style={styles.reportReason}>
                    Причина: {r.moderationReason}
                  </Text>
                ) : null}
                <Text style={styles.reportDate}>
                  {new Date(r.createdAt).toLocaleDateString("ru-RU")}
                </Text>
              </View>
            ))
          )}
        </View>

        <Pressable style={styles.logoutButton} onPress={logout}>
          <Ionicons name="log-out-outline" size={18} color={Colors.light.danger} />
          <Text style={styles.logoutText}>Выйти</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  authLoading: {
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    textAlign: "center",
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 8,
  },
  logoCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.light.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.light.tint,
    marginTop: 6,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  authPrompt: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  authTitle: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginTop: 8,
  },
  authSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  authButton: {
    marginTop: 16,
    backgroundColor: Colors.light.tint,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 10,
  },
  authButtonText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  profileHeader: {
    alignItems: "center",
    paddingTop: 16,
    paddingBottom: 20,
  },
  avatarContainer: {
    position: "relative",
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.light.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarEditBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.light.tint,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  profileName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    marginTop: 12,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  profileCity: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  editProfileButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
  },
  editProfileText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.light.tint,
  },
  editForm: {
    width: "100%",
    marginTop: 12,
    gap: 8,
  },
  editInput: {
    backgroundColor: Colors.light.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
  },
  editActions: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  editCancelButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  editSaveButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.light.border,
    gap: 4,
  },
  statValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  adminButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.tint,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    gap: 8,
  },
  adminButtonText: {
    flex: 1,
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  achievementsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  achievementsCount: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.light.surfaceSecondary,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  achievementsCountText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.textSecondary,
  },
  achievementsList: {
    gap: 10,
    marginTop: 10,
  },
  achievementCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  achievementCardUnlocked: {
    borderColor: Colors.light.tint,
    backgroundColor: "#F4FBF8",
  },
  achievementIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.light.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  achievementIconWrapUnlocked: {
    backgroundColor: Colors.light.tint,
  },
  achievementBody: {
    flex: 1,
  },
  achievementTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  achievementDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  achievementProgress: {
    height: 6,
    backgroundColor: Colors.light.surfaceSecondary,
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 8,
  },
  achievementProgressFill: {
    height: "100%",
    backgroundColor: Colors.light.tint,
  },
  achievementProgressText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    marginTop: 4,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginBottom: 8,
  },
  emptyReports: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  reportCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  reportHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  reportStatus: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    flex: 1,
  },
  reportPoints: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  reportPointsText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.accent,
  },
  reportEventTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  reportTaskTitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  reportComment: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
    marginTop: 4,
  },
  reportReason: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.danger,
    marginTop: 4,
  },
  reportDate: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 4,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    marginTop: 8,
  },
  logoutText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.light.danger,
  },
});
