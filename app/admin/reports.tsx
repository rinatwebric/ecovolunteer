import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Platform,
  Alert,
  TextInput,
  Modal,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { Image } from "expo-image";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";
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
  const base = `Геометка: ${Number(report.geoLat).toFixed(4)}, ${Number(report.geoLng).toFixed(4)}`;
  if (report.eventLat == null || report.eventLng == null) return base;
  const km = distanceKm(report.geoLat, report.geoLng, report.eventLat, report.eventLng);
  return `${base} · до места события ~${km.toFixed(1)} км`;
};

export default function AdminReportsScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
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
      Alert.alert(
        "Ошибка",
        err?.message || "Не удалось обновить отчет"
      );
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
          <Ionicons name="arrow-back" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>Отчёты</Text>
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
          >
            На проверке
          </Text>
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
          >
            Все
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.light.tint} />
        </View>
      ) : isError ? (
        <View style={styles.errorState}>
          <Ionicons name="alert-circle" size={40} color={Colors.light.danger} />
          <Text style={styles.errorTitle}>Ошибка загрузки</Text>
          <Text style={styles.errorMessage}>
            {typeof error === "string"
              ? error
              : error instanceof Error
              ? error.message
              : typeof (error as any)?.message === "string"
              ? (error as any).message
              : "Не удалось загрузить отчёты"}
          </Text>
          <Pressable style={styles.retryButton} onPress={() => refetch()}>
            <Text style={styles.retryText}>Повторить</Text>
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
              <Ionicons name="document-text-outline" size={48} color={Colors.light.tabIconDefault} />
              <Text style={styles.emptyTitle}>Нет отчётов</Text>
              <Text style={styles.emptySubtitle}>
                {filter === "pending"
                  ? "Нет отчётов на проверке"
                  : "Пока нет отправленных отчётов"}
              </Text>
            </View>
          ) : (
            reports.map((report: any) => (
              <View key={report.id} style={styles.reportCard}>
                <View style={styles.reportHeader}>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          STATUS_COLORS[report.moderationStatus] + "20",
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        {
                          backgroundColor:
                            STATUS_COLORS[report.moderationStatus],
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.statusText,
                        {
                          color: STATUS_COLORS[report.moderationStatus],
                        },
                      ]}
                    >
                      {STATUS_LABELS[report.moderationStatus] || report.moderationStatus}
                    </Text>
                  </View>
                  <View style={styles.pointsBadge}>
                    <Ionicons name="star" size={12} color={Colors.light.accent} />
                    <Text style={styles.pointsText}>{report.taskPoints} баллов</Text>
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
                    Причина отклонения: {report.moderationReason}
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
                  {new Date(report.createdAt).toLocaleString("ru-RU")}
                </Text>

                {(report.moderationStatus === "pending" ||
                  report.moderationStatus === "rejected") && (
                  <View style={styles.actionRow}>
                    <AnimatedPressable
                      style={styles.approveButton}
                      onPress={() => handleApprove(report.id)}
                      disabled={moderateMutation.isPending}
                    >
                      <Ionicons name="checkmark" size={18} color="#fff" />
                      <Text style={styles.approveText}>Одобрить</Text>
                    </AnimatedPressable>
                    <AnimatedPressable
                      style={styles.rejectButton}
                      onPress={() => handleReject(report.id)}
                      disabled={moderateMutation.isPending}
                    >
                      <Ionicons name="close" size={18} color={Colors.light.danger} />
                      <Text style={styles.rejectText}>Отклонить</Text>
                    </AnimatedPressable>
                  </View>
                )}

                {rejectingId === report.id && (
                  <View style={styles.rejectForm}>
                    <TextInput
                      style={styles.rejectInput}
                      value={rejectReason}
                      onChangeText={setRejectReason}
                      placeholder="Причина отклонения (необязательно)"
                      placeholderTextColor={Colors.light.textSecondary}
                    />
                    <View style={styles.rejectActions}>
                      <Pressable
                        style={styles.rejectCancelButton}
                        onPress={() => setRejectingId(null)}
                      >
                        <Text style={styles.rejectCancelText}>Отмена</Text>
                      </Pressable>
                      <Pressable
                        style={styles.rejectConfirmButton}
                        onPress={() => handleReject(report.id)}
                      >
                        <Text style={styles.rejectConfirmText}>
                          Подтвердить
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}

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
          <Text style={styles.photoModalHint}>Нажмите, чтобы закрыть</Text>
        </Pressable>
      </Modal>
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
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.light.surface,
    borderWidth: 1,
    borderColor: Colors.light.border,
    alignItems: "center",
  },
  filterChipActive: {
    backgroundColor: Colors.light.tint,
    borderColor: Colors.light.tint,
  },
  filterText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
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
    color: Colors.light.text,
  },
  errorMessage: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.light.tint,
  },
  retryText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  content: {
    paddingHorizontal: 20,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  reportCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.light.border,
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
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  pointsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.light.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pointsText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.warning,
  },
  reportUser: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  reportEvent: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.tint,
    marginTop: 2,
  },
  reportTask: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 1,
  },
  reportComment: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
    marginTop: 6,
    backgroundColor: Colors.light.surfaceSecondary,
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
    color: Colors.light.textSecondary,
    marginTop: 6,
  },
  reportGeo: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 6,
  },
  reportReason: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.danger,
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
    backgroundColor: Colors.light.success,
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
    backgroundColor: Colors.light.dangerLight,
    borderRadius: 8,
    paddingVertical: 10,
  },
  rejectText: {
    color: Colors.light.danger,
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  rejectForm: {
    marginTop: 8,
    gap: 8,
  },
  rejectInput: {
    backgroundColor: Colors.light.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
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
    backgroundColor: Colors.light.surfaceSecondary,
  },
  rejectCancelText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
  },
  rejectConfirmButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: Colors.light.danger,
  },
  rejectConfirmText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
