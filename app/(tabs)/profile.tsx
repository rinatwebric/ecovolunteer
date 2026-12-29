import React, { useMemo, useState, useCallback, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Platform,
  TextInput,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";
import type { TranslationKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { HeaderPreferenceButtons } from "@/components/PreferencesControls";
import { Enter } from "@/components/Enter";
import Animated, {
  FadeInUp,
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";

const STATUS_LABELS: Record<string, TranslationKey> = {
  pending: "status.pending",
  approved: "status.approved",
  rejected: "status.rejected",
};

function AnimatedProgressFill({ pct }: { pct: number }) {
  const { theme } = usePreferences();
  const fillStyles = useMemo(() => createStyles(theme), [theme]);
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(reduceMotion ? pct : 0);
  const previousRef = useRef(0);

  // Wall-clock interval (not rAF/Reanimated timing): lands on the final
  // width even in background tabs where rAF pauses.
  useEffect(() => {
    if (reduceMotion) {
      previousRef.current = pct;
      setDisplay(pct);
      return;
    }
    const from = previousRef.current;
    if (from === pct) {
      setDisplay(pct);
      return;
    }
    const duration = 900;
    const start = Date.now();
    const timer = setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (pct - from) * eased);
      if (t >= 1) {
        clearInterval(timer);
        previousRef.current = pct;
        setDisplay(pct);
      }
    }, 16);
    return () => {
      clearInterval(timer);
      previousRef.current = pct;
    };
  }, [pct, reduceMotion]);

  return (
    <View
      style={[
        fillStyles.achievementProgressFill,
        { width: "100%", transform: [{ scaleX: display }], transformOrigin: "left center" },
      ]}
    />
  );
}

export default function ProfileScreen() {
  const { theme, t, locale } = usePreferences();
  const reduceMotion = useReducedMotion();
  const { isDesktop } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const STATUS_COLORS: Record<string, string> = {
    pending: theme.pending,
    approved: theme.approved,
    rejected: theme.rejected,
  };
  const insets = useSafeAreaInsets();
  const { user, logout, refreshUser, isLoading: authLoading } = useAuth();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editCity, setEditCity] = useState("");
  const [saving, setSaving] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [alertDialog, setAlertDialog] = useState<{ title: string; message: string } | null>(null);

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
        title: t("achievement.firstReport.title"),
        description: t("achievement.firstReport.description"),
        icon: "document-text-outline",
        value: reportCount,
        target: 1,
      },
      {
        id: "first_approval",
        title: t("achievement.verifiedVolunteer.title"),
        description: t("achievement.verifiedVolunteer.description"),
        icon: "checkmark-circle-outline",
        value: approvedCount,
        target: 1,
      },
      {
        id: "five_approvals",
        title: t("achievement.participant.title"),
        description: t("achievement.participant.description"),
        icon: "leaf-outline",
        value: approvedCount,
        target: 5,
      },
      {
        id: "ten_approvals",
        title: t("achievement.ecoHero.title"),
        description: t("achievement.ecoHero.description"),
        icon: "sparkles-outline",
        value: approvedCount,
        target: 10,
      },
      {
        id: "100_points",
        title: t("achievement.pointsCollector.title"),
        description: t("achievement.pointsCollector.description"),
        icon: "star-outline",
        value: pointsTotal,
        target: 100,
      },
      {
        id: "500_points",
        title: t("achievement.changemaker.title"),
        description: t("achievement.changemaker.description"),
        icon: "trophy-outline",
        value: pointsTotal,
        target: 500,
      },
      {
        id: "1000_points",
        title: t("achievement.greenLegend.title"),
        description: t("achievement.greenLegend.description"),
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
  }, [reports, user, t]);

  const unlockedCount = achievements.filter((item) => item.unlocked).length;

  const topInset = Platform.OS === "web" ? 0 : insets.top;

  if (authLoading) {
    return (
      <View style={[styles.container, styles.authLoading, { paddingTop: topInset }]}>
        <ActivityIndicator size="large" color={theme.tint} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: topInset }]}>
        <View style={[styles.header, isDesktop && styles.headerDesktop]}>
          <Text style={styles.headerTitle}>{t("tab.profile")}</Text>
          {!isDesktop ? <HeaderPreferenceButtons /> : null}
        </View>
        <View style={styles.authPrompt}>
          <Ionicons name="person-circle-outline" size={64} color={theme.tabIconDefault} />
          <Text style={styles.authTitle}>{t("profile.signInTitle")}</Text>
          <Text style={styles.authSubtitle}>{t("profile.signInSubtitle")}</Text>
          <Pressable
            style={styles.authButton}
            onPress={() => router.push("/auth")}
          >
            <Text style={styles.authButtonText}>{t("common.signIn")}</Text>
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
      setAlertDialog({ title: t("common.error"), message: err?.message || t("profile.photoLoadError") });
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await api.updateProfile({ name: editName, city: editCity });
      await refreshUser();
      setEditing(false);
    } catch {
      setAlertDialog({ title: t("common.error"), message: t("profile.updateError") });
    }
    setSaving(false);
  };

  const startEditing = () => {
    setEditName(user.name);
    setEditCity(user.city || "");
    setEditing(true);
  };

  const handleSignOut = () => setShowSignOutConfirm(true);

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={[styles.header, isDesktop && styles.headerDesktop]}>
        <Text style={styles.headerTitle}>{t("tab.profile")}</Text>
        {!isDesktop ? <HeaderPreferenceButtons /> : null}
      </View>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, isDesktop && styles.scrollContentDesktop]}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.profileHeader}>
          <Pressable onPress={handlePickAvatar} style={styles.avatarContainer}>
            {user.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={36} color={theme.textSecondary} />
              </View>
            )}
            <View style={styles.avatarEditBadge}>
              <Ionicons name="camera" size={12} color="#fff" />
            </View>
          </Pressable>

          {editing ? (
            <View style={[styles.editForm, isDesktop && styles.editFormDesktop]}>
              <View>
                <Text style={styles.editLabel}>{t("profile.namePlaceholder")}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editName}
                  onChangeText={setEditName}
                  placeholder={t("profile.namePlaceholder")}
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
              <View>
                <Text style={styles.editLabel}>{t("profile.cityPlaceholder")}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editCity}
                  onChangeText={setEditCity}
                  placeholder={t("profile.cityPlaceholder")}
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
              <View style={styles.editActions}>
                <AnimatedPressable
                  style={styles.editCancelButton}
                  onPress={() => setEditing(false)}
                >
                  <Ionicons name="close" size={16} color={theme.textSecondary} />
                  <Text style={styles.editCancelText}>{t("common.cancel")}</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  style={styles.editSaveButton}
                  onPress={handleSaveProfile}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="checkmark" size={16} color="#fff" />
                      <Text style={styles.editSaveText}>{t("common.save")}</Text>
                    </>
                  )}
                </AnimatedPressable>
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.profileName}>{user.name}</Text>
              {user.city && (
                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={14} color={theme.textSecondary} />
                  <Text style={styles.profileCity}>{user.city}</Text>
                </View>
              )}
              <Pressable style={styles.editProfileButton} onPress={startEditing}>
                <Ionicons name="create-outline" size={16} color={theme.tint} />
                <Text style={styles.editProfileText}>{t("profile.editProfile")}</Text>
              </Pressable>
            </>
          )}
        </View>

        <View style={[styles.statsRow, isDesktop && styles.statsRowDesktop]}>
          <View style={styles.statCard}>
            <Ionicons name="star" size={20} color={theme.accent} />
            <AnimatedNumber value={user.pointsTotal} style={styles.statValue} />
            <Text style={styles.statLabel}>{t("profile.total")}</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="calendar" size={20} color={theme.tint} />
            <AnimatedNumber value={user.pointsWeek} style={styles.statValue} />
            <Text style={styles.statLabel}>{t("profile.thisWeek")}</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="trending-up" size={20} color={theme.success} />
            <AnimatedNumber value={user.pointsMonth} style={styles.statValue} />
            <Text style={styles.statLabel}>{t("profile.thisMonth")}</Text>
          </View>
        </View>

        {user.isAdmin && (
          <AnimatedPressable
            style={[styles.adminButton, isDesktop && styles.centeredNarrowDesktop]}
            onPress={() => router.push("/admin")}
          >
            <Ionicons name="shield-checkmark" size={20} color="#fff" />
            <Text style={styles.adminButtonText}>{t("profile.adminPanel")}</Text>
            <Ionicons name="chevron-forward" size={18} color="#fff" />
          </AnimatedPressable>
        )}

        <View style={styles.section}>
          <View style={styles.achievementsHeader}>
            <Text style={styles.sectionTitle}>{t("profile.achievements")}</Text>
            <View style={styles.achievementsCount}>
              <Ionicons name="ribbon-outline" size={14} color={theme.textSecondary} />
              <Text style={styles.achievementsCountText}>
                {unlockedCount}/{achievements.length}
              </Text>
            </View>
          </View>
          <View style={[styles.achievementsList, isDesktop && styles.achievementsGrid]}>
            {achievements.map((item, index) => {
              const progressPct =
                item.target > 0 ? Math.min(1, item.progress / item.target) : 0;
              return (
                <Enter key={item.id} delay={Math.min(index, 6) * 55} style={isDesktop ? styles.achievementItemDesktop : undefined}>
                <View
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
                      color={item.unlocked ? "#fff" : theme.textSecondary}
                    />
                  </View>
                  <View style={styles.achievementBody}>
                    <Text style={styles.achievementTitle}>{item.title}</Text>
                    <Text style={styles.achievementDesc}>{item.description}</Text>
                    <View style={styles.achievementProgress}>
                      <AnimatedProgressFill pct={progressPct} />
                    </View>
                    <Text style={styles.achievementProgressText}>
                      {item.progress}/{item.target}
                    </Text>
                  </View>
                </View>
                </Enter>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.myReports")}</Text>
          {reportsLoading ? (
            <ActivityIndicator
              size="small"
              color={theme.tint}
              style={{ marginTop: 20 }}
            />
          ) : !reports || reports.length === 0 ? (
            <View style={styles.emptyReports}>
              <Ionicons name="document-text-outline" size={36} color={theme.tabIconDefault} />
              <Text style={styles.emptyText}>{t("profile.noReportsYet")}</Text>
            </View>
          ) : (
            <View style={isDesktop ? styles.reportsGrid : undefined}>
            {reports.map((r: any, index: number) => (
              <Animated.View
                key={r.id}
                style={isDesktop ? styles.reportItemDesktop : undefined}
                entering={reduceMotion ? undefined : FadeInUp.duration(220).delay(Math.min(index, 5) * 50)}
                exiting={reduceMotion ? undefined : FadeOut.duration(180)}
                layout={reduceMotion ? undefined : LinearTransition.springify().damping(20)}
              >
              <View style={styles.reportCard}>
                <View style={styles.reportHeader}>
                  <Ionicons
                    name={r.moderationStatus === "approved" ? "checkmark-circle" : r.moderationStatus === "rejected" ? "close-circle" : "time-outline"}
                    size={14}
                    color={STATUS_COLORS[r.moderationStatus] || theme.textSecondary}
                  />
                  <Text style={styles.reportStatus}>
                    {t((STATUS_LABELS[r.moderationStatus] || "status.pending") as TranslationKey)}
                  </Text>
                  {r.pointsAwarded != null && r.pointsAwarded > 0 && (
                    <View style={styles.reportPoints}>
                      <Ionicons name="star" size={12} color={theme.accent} />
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
                    {t("profile.reason", { reason: r.moderationReason })}
                  </Text>
                ) : null}
                <Text style={styles.reportDate}>
                  {new Date(r.createdAt).toLocaleDateString(locale)}
                </Text>
              </View>
              </Animated.View>
            ))}
            </View>
          )}
        </View>

        <AnimatedPressable style={[styles.logoutButton, isDesktop && styles.centeredNarrowDesktop]} onPress={handleSignOut}>
          <Ionicons name="log-out-outline" size={18} color={theme.danger} />
          <Text style={styles.logoutText}>{t("profile.signOut")}</Text>
        </AnimatedPressable>
      </ScrollView>

      <ConfirmDialog
        visible={showSignOutConfirm}
        title={t("profile.signOutConfirmTitle")}
        message={t("profile.signOutConfirmMessage")}
        confirmLabel={t("profile.signOut")}
        cancelLabel={t("common.cancel")}
        destructive
        onCancel={() => setShowSignOutConfirm(false)}
        onConfirm={() => {
          setShowSignOutConfirm(false);
          logout();
        }}
      />
      <ConfirmDialog
        visible={!!alertDialog}
        title={alertDialog?.title ?? ""}
        message={alertDialog?.message}
        confirmLabel={t("common.ok")}
        onConfirm={() => setAlertDialog(null)}
      />
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  authLoading: {
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: theme.text,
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
    color: theme.text,
    marginTop: 8,
  },
  authSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
  },
  authButton: {
    marginTop: 16,
    backgroundColor: theme.tint,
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
    backgroundColor: theme.surfaceSecondary,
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
    backgroundColor: theme.tint,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  profileName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: theme.text,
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
    color: theme.textSecondary,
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
    color: theme.tint,
  },
  editForm: {
    width: "100%",
    marginTop: 12,
    gap: 12,
  },
  editLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: theme.textSecondary,
    marginBottom: 6,
  },
  editInput: {
    backgroundColor: theme.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: theme.text,
  },
  editActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  editCancelButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.surface,
  },
  editCancelText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: theme.textSecondary,
  },
  editSaveButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.tint,
  },
  editSaveText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: theme.border,
    gap: 4,
  },
  statValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: theme.text,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
  },
  adminButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.tint,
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
    backgroundColor: theme.surfaceSecondary,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  achievementsCountText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: theme.textSecondary,
  },
  achievementsList: {
    gap: 10,
    marginTop: 10,
  },
  achievementCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.border,
  },
  achievementCardUnlocked: {
    borderColor: theme.tint,
    backgroundColor: theme.tintLight,
  },
  achievementIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  achievementIconWrapUnlocked: {
    backgroundColor: theme.tint,
  },
  achievementBody: {
    flex: 1,
  },
  achievementTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
  },
  achievementDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 2,
  },
  achievementProgress: {
    height: 6,
    backgroundColor: theme.surfaceSecondary,
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 8,
  },
  achievementProgressFill: {
    height: "100%",
    backgroundColor: theme.tint,
  },
  achievementProgressText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
    marginTop: 4,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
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
    color: theme.textSecondary,
  },
  reportCard: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.border,
  },
  reportHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  reportStatus: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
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
    color: theme.accent,
  },
  reportEventTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
  },
  reportTaskTitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 2,
  },
  reportComment: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: theme.text,
    marginTop: 4,
  },
  reportReason: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: theme.danger,
    marginTop: 4,
  },
  reportDate: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 4,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.dangerLight,
    backgroundColor: theme.surface,
    marginTop: 16,
  },
  logoutText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: theme.danger,
  },
  headerDesktop: {
    width: "100%",
    maxWidth: 1040,
    alignSelf: "center",
  },
  scrollContentDesktop: {
    width: "100%",
    maxWidth: 1040,
    alignSelf: "center",
    paddingBottom: 40,
  },
  editFormDesktop: {
    maxWidth: 520,
    alignSelf: "center",
  },
  statsRowDesktop: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },
  centeredNarrowDesktop: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  achievementsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  achievementItemDesktop: {
    flexGrow: 1,
    flexBasis: "48%",
    minWidth: 0,
  },
  reportsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  reportItemDesktop: {
    flexGrow: 1,
    flexBasis: "48%",
    minWidth: 0,
  },
});
