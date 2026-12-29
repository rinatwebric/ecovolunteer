import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Platform,
  TextInput,
  Modal,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { Image } from "expo-image";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";
import type { TranslationKey } from "@/lib/i18n";
import { tCurrent } from "@/lib/i18n";
import { api } from "@/lib/api";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { ConfirmDialog } from "@/components/ConfirmDialog";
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

const distanceKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const formatGeo = (report: any): string | null => {
  if (report.geoLat == null || report.geoLng == null) return null;
  const base = tCurrent("reports.geo", {
    lat: Number(report.geoLat).toFixed(4),
    lng: Number(report.geoLng).toFixed(4),
  });
  if (report.eventLat == null || report.eventLng == null) return base;
  const km = distanceKm(report.geoLat, report.geoLng, report.eventLat, report.eventLng);
  return tCurrent("reports.geoDistance", { base, km: km.toFixed(1) });
};

export default function AdminReportsScreen() {
  const { theme, t, locale } = usePreferences();
  const reduceMotion = useReducedMotion();
  const { isDesktop } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme, isDesktop), [theme, isDesktop]);
  const STATUS_COLORS: Record<string, string> = {
    pending: theme.pending,
    approved: theme.approved,
    rejected: theme.rejected,
  };
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [alertDialog, setAlertDialog] = useState<{ title: string; message: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [selectedPhotoUri, setSelectedPhotoUri] = useState<string | null>(null);

  const {
    data: reports,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["admin-reports", filter],
    queryFn: () => api.adminGetReports(filter === "pending" ? "pending" : undefined),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnReconnect: true,
  });

  const moderateMutation = useMutation({
    mutationFn: ({
      id,
      approve,
      reason,
    }: {
      id: string;
      approve: boolean;
      reason?: string;
    }) => api.adminModerateReport(id, approve, reason),
    onError: (err: any) => {
      setAlertDialog({
        title: t("common.error"),
        message: err?.message || t("reports.updateFailed"),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-reports"] });
      qc.invalidateQueries({ queryKey: ["admin-pending-reports"] });
      qc.invalidateQueries({ queryKey: ["leaderboard"] });
      setRejectingId(null);
      setRejectReason("");
    },
  });

  const handleApprove = (id: string) => {
    moderateMutation.mutate({ id, approve: true });
  };

  const handleReject = (id: string) => {
    if (rejectingId === id) {
      moderateMutation.mutate({
        id,
        approve: false,
        reason: rejectReason.trim() || undefined,
      });
    } else {
      setRejectingId(id);
      setRejectReason("");
    }
  };

  const topInset = Platform.OS === "web" ? 0 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/admin");
    }
  };

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>{t("reports.title")}</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.filterRow}>
        <Pressable
          style={[
            styles.filterChip,
            filter === "pending" && styles.filterChipActive,
          ]}
          onPress={() => setFilter("pending")}
        >
          <Text
            style={[
              styles.filterText,
              filter === "pending" && styles.filterTextActive,
            ]}
          >{t("status.pending")}</Text>
        </Pressable>
        <Pressable
          style={[
            styles.filterChip,
            filter === "all" && styles.filterChipActive,
          ]}
          onPress={() => setFilter("all")}
        >
          <Text
            style={[
              styles.filterText,
              filter === "all" && styles.filterTextActive,
            ]}
          >{t("filter.all")}</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.tint} />
        </View>
      ) : isError ? (
        <View style={styles.errorState}>
          <Ionicons name="alert-circle" size={40} color={theme.danger} />
          <Text style={styles.errorTitle}>{t("reports.loadErrorTitle")}</Text>
          <Text style={styles.errorMessage}>
            {typeof error === "string"
              ? error
              : error instanceof Error
              ? error.message
              : typeof (error as any)?.message === "string"
              ? (error as any).message
              : t("reports.loadErrorFallback")}
          </Text>
          <Pressable style={styles.retryButton} onPress={() => refetch()}>
            <Text style={styles.retryText}>{t("common.retry")}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: bottomInset + 20 },
          ]}
        >
          {!reports || reports.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="document-text-outline" size={48} color={theme.tabIconDefault} />
              <Text style={styles.emptyTitle}>{t("reports.emptyTitle")}</Text>
              <Text style={styles.emptySubtitle}>
                {filter === "pending"
                  ? t("reports.emptyInReview")
                  : t("reports.emptyNone")}
              </Text>
            </View>
          ) : (
            <View style={styles.reportsGrid}>
            {reports.map((report: any, index: number) => (
              <Animated.View
                key={report.id}
                style={styles.reportItem}
                entering={reduceMotion ? undefined : FadeInUp.duration(220).delay(Math.min(index, 5) * 50)}
                exiting={reduceMotion ? undefined : FadeOut.duration(180)}
                layout={reduceMotion ? undefined : LinearTransition.springify().damping(20)}
              >
              <View style={styles.reportCard}>
                <View style={styles.reportHeader}>
                  <View style={styles.statusBadge}>
                    <Ionicons
                      name={report.moderationStatus === "approved" ? "checkmark-circle" : report.moderationStatus === "rejected" ? "close-circle" : "time-outline"}
                      size={14}
                      color={STATUS_COLORS[report.moderationStatus]}
                    />
                    <Text style={styles.statusText}>
                      {t((STATUS_LABELS[report.moderationStatus] || "status.pending") as TranslationKey)}
                    </Text>
                  </View>
                  <View style={styles.pointsBadge}>
                    <Ionicons name="star" size={12} color={theme.accent} />
                    <Text style={styles.pointsText}>{t("common.points", { points: report.taskPoints })}</Text>
                  </View>
                </View>

                <Text style={styles.reportUser}>{report.userName}</Text>
                <Text style={styles.reportEvent}>{report.eventTitle}</Text>
                <Text style={styles.reportTask}>{report.taskTitle}</Text>

                {report.comment && (
                  <Text style={styles.reportComment}>{report.comment}</Text>
                )}

                {report.moderationStatus === "rejected" && report.moderationReason ? (
                  <Text style={styles.reportReason}>
                    {t("reports.rejectionReason", { reason: report.moderationReason })}
                  </Text>
                ) : null}

                {report.photoUrls && report.photoUrls.length > 0 && (
                  <View style={styles.photosRow}>
                    {report.photoUrls.map((url: string, i: number) => (
                      <Pressable key={i} onPress={() => setSelectedPhotoUri(url)}>
                        <Image
                          source={{
                            uri: url,
                          }}
                          style={styles.reportPhoto}
                        />
                      </Pressable>
                    ))}
                  </View>
                )}

                {formatGeo(report) ? (
                  <Text style={styles.reportGeo}>{formatGeo(report)}</Text>
                ) : null}

                <Text style={styles.reportDate}>
                  {new Date(report.createdAt).toLocaleString(locale)}
                </Text>

                {report.moderationStatus === "pending" && (
                  <View style={styles.actionRow}>
                    <AnimatedPressable
                      style={styles.approveButton}
                      onPress={() => handleApprove(report.id)}
                      disabled={moderateMutation.isPending}
                    >
                      <Ionicons name="checkmark" size={18} color="#fff" />
                      <Text style={styles.approveText}>{t("reports.approve")}</Text>
                    </AnimatedPressable>
                    <AnimatedPressable
                      style={styles.rejectButton}
                      onPress={() => handleReject(report.id)}
                      disabled={moderateMutation.isPending}
                    >
                      <Ionicons name="close" size={18} color={theme.danger} />
                      <Text style={styles.rejectText}>{t("reports.reject")}</Text>
                    </AnimatedPressable>
                  </View>
                )}

                {rejectingId === report.id && (
                  <View style={styles.rejectForm}>
                    <TextInput
                      style={styles.rejectInput}
                      value={rejectReason}
                      onChangeText={setRejectReason}
                      placeholder={t("reports.rejectReasonPlaceholder")}
                      placeholderTextColor={theme.textSecondary}
                    />
                    <View style={styles.rejectActions}>
                      <Pressable
                        style={styles.rejectCancelButton}
                        onPress={() => setRejectingId(null)}
                      >
                        <Text style={styles.rejectCancelText}>{t("common.cancel")}</Text>
                      </Pressable>
                      <Pressable
                        style={styles.rejectConfirmButton}
                        onPress={() => handleReject(report.id)}
                      >
                        <Text style={styles.rejectConfirmText}>{t("reports.confirmReject")}</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
              </Animated.View>
            ))}
            </View>
          )}
        </ScrollView>
      )}

      <ConfirmDialog
        visible={!!alertDialog}
        title={alertDialog?.title ?? ""}
        message={alertDialog?.message}
        confirmLabel={t("common.ok")}
        onConfirm={() => setAlertDialog(null)}
      />
      <Modal
        visible={!!selectedPhotoUri}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPhotoUri(null)}
      >
        <Pressable style={styles.photoModal} onPress={() => setSelectedPhotoUri(null)}>
          {selectedPhotoUri ? (
            <Image
              source={{ uri: selectedPhotoUri }}
              style={styles.photoModalImage}
              contentFit="contain"
            />
          ) : null}
          <Text style={styles.photoModalHint}>{t("reports.tapToClose")}</Text>
        </Pressable>
      </Modal>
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
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 8,
    ...(isDesktop ? { width: "100%" as const, maxWidth: 1180, alignSelf: "center" as const } : {}),
  },
  filterChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: "center",
  },
  filterChipActive: {
    backgroundColor: theme.tint,
    borderColor: theme.tint,
  },
  filterText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
  },
  filterTextActive: {
    color: "#fff",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  errorState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 8,
  },
  errorTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
  },
  errorMessage: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: theme.tint,
  },
  retryText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  content: {
    paddingHorizontal: 20,
    ...(isDesktop ? { width: "100%", maxWidth: 1180, alignSelf: "center" as const } : {}),
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
  },
  reportsGrid: {
    ...(isDesktop ? { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 12 } : {}),
  },
  reportItem: {
    ...(isDesktop ? { flexBasis: "48%", flexGrow: 1 } : {}),
  },
  reportCard: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.border,
  },
  reportHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: theme.text,
  },
  pointsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: theme.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pointsText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: theme.warning,
  },
  reportUser: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
  },
  reportEvent: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.tint,
    marginTop: 2,
  },
  reportTask: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 1,
  },
  reportComment: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: theme.text,
    marginTop: 6,
    backgroundColor: theme.surfaceSecondary,
    padding: 8,
    borderRadius: 8,
  },
  photosRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  reportPhoto: {
    width: 70,
    height: 70,
    borderRadius: 8,
  },
  reportDate: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 6,
  },
  reportGeo: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 6,
  },
  reportReason: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.danger,
    marginTop: 6,
  },
  photoModal: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    gap: 12,
  },
  photoModalImage: {
    width: "100%",
    height: "80%",
    borderRadius: 12,
  },
  photoModalHint: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#fff",
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  approveButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: theme.success,
    borderRadius: 8,
    paddingVertical: 10,
  },
  approveText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  rejectButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: theme.dangerLight,
    borderRadius: 8,
    paddingVertical: 10,
  },
  rejectText: {
    color: theme.danger,
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  rejectForm: {
    marginTop: 8,
    gap: 8,
  },
  rejectInput: {
    backgroundColor: theme.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: theme.text,
  },
  rejectActions: {
    flexDirection: "row",
    gap: 8,
  },
  rejectCancelButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: theme.surfaceSecondary,
  },
  rejectCancelText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
  },
  rejectConfirmButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: theme.danger,
  },
  rejectConfirmText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
