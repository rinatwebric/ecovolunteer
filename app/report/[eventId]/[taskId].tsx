import React, { useState, useEffect, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { Image } from "expo-image";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export default function ReportScreen() {
  const { theme, t } = usePreferences();
  const { isDesktop } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme, isDesktop), [theme, isDesktop]);
  const { eventId, taskId } = useLocalSearchParams<{
    eventId: string;
    taskId: string;
  }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [comment, setComment] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [location, setLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [infoDialog, setInfoDialog] = useState<{
    title: string;
    message: string;
    onConfirm?: () => void;
  } | null>(null);

  const { data: existingReport, isLoading: reportLoading } = useQuery({
    queryKey: ["my-report-task", taskId],
    queryFn: () => api.getMyReportForTask(taskId!),
    enabled: !!taskId && !!user,
  });

  const isRejectedReport = existingReport?.moderationStatus === "rejected";
  const alreadyReported = !!existingReport && !isRejectedReport;

  useEffect(() => {
    fetchLocation();
  }, []);

  const fetchLocation = async () => {
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        setLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      }
    } catch {}
    setLocationLoading(false);
  };

  const pickPhoto = async () => {
    if (photos.length >= 3) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]) {
        setPhotos((prev) => [...prev, result.assets[0].uri]);
      }
    } catch {}
  };

  const takePhoto = async () => {
    if (photos.length >= 3) return;
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") return;
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]) {
        setPhotos((prev) => [...prev, result.assets[0].uri]);
      }
    } catch {}
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (alreadyReported) {
      setInfoDialog({ title: t("report.alreadySentTitle"), message: t("report.alreadySentMessage") });
      return;
    }
    if (photos.length === 0) {
      setInfoDialog({ title: t("report.needTitle"), message: t("report.addPhotoFirst") });
      return;
    }
    setSubmitting(true);
    try {
      const photoUrls = await api.uploadReportPhotos(photos);
      await api.submitReport({
        eventId: eventId!,
        taskId: taskId!,
        comment,
        geoLat: location?.lat,
        geoLng: location?.lng,
        photoUrls,
      });

      qc.invalidateQueries({ queryKey: ["my-reports"] });
      qc.invalidateQueries({ queryKey: ["my-reports-event", eventId] });
      qc.invalidateQueries({ queryKey: ["my-report-task", taskId] });
      setInfoDialog({
        title: t("common.done"),
        message: t("report.sentMessage"),
        onConfirm: () => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace(`/event/${eventId}`);
          }
        },
      });
    } catch (err: any) {
      setInfoDialog({ title: t("common.error"), message: err.message || t("report.sendFailed") });
    }
    setSubmitting(false);
  };

  const topInset = Platform.OS === "web" ? 0 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={styles.container}>
      <ConfirmDialog
        visible={!!infoDialog}
        title={infoDialog?.title ?? ""}
        message={infoDialog?.message}
        confirmLabel={t("common.ok")}
        onConfirm={() => {
          const cb = infoDialog?.onConfirm;
          setInfoDialog(null);
          cb?.();
        }}
      />
      <View style={[styles.topBar, { paddingTop: topInset }]}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>{t("report.title")}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomInset + 80 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {isRejectedReport && (
          <View style={styles.rejectedBanner}>
            <Ionicons name="alert-circle" size={18} color={theme.danger} />
            <Text style={styles.rejectedText}>
              {t("report.rejectedTitle")}
              {existingReport.moderationReason
                ? `: ${existingReport.moderationReason}`
                : ""}
              {t("report.rejectedSuffix")}
            </Text>
          </View>
        )}
        {alreadyReported && (
          <View style={styles.reportedBanner}>
            <Ionicons name="checkmark-circle" size={18} color={theme.success} />
            <Text style={styles.reportedText}>
              {existingReport.moderationStatus === "approved"
                ? t("report.approvedForTask")
                : t("report.alreadyForTask")}
            </Text>
          </View>
        )}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("report.photosTitle")}</Text>
          <View style={styles.photosRow}>
            {photos.map((uri, i) => (
              <View key={i} style={styles.photoContainer}>
                <Image source={{ uri }} style={styles.photo} />
                <Pressable
                  style={styles.removePhoto}
                  onPress={() => removePhoto(i)}
                >
                  <Ionicons name="close-circle" size={22} color={theme.danger} />
                </Pressable>
              </View>
            ))}
            {photos.length < 3 && (
              <View style={styles.photoActions}>
                <Pressable style={styles.addPhotoButton} onPress={pickPhoto}>
                  <Ionicons name="images-outline" size={24} color={theme.tint} />
                  <Text style={styles.addPhotoText}>{t("report.gallery")}</Text>
                </Pressable>
                {Platform.OS !== "web" && (
                  <Pressable style={styles.addPhotoButton} onPress={takePhoto}>
                    <Ionicons name="camera-outline" size={24} color={theme.tint} />
                    <Text style={styles.addPhotoText}>{t("report.camera")}</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("report.comment")}</Text>
          <TextInput
            style={styles.commentInput}
            value={comment}
            onChangeText={setComment}
            placeholder={t("report.commentPlaceholder")}
            placeholderTextColor={theme.textSecondary}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("report.location")}</Text>
          <View style={styles.locationCard}>
            <Ionicons
              name="location"
              size={20}
              color={location ? theme.success : theme.textSecondary}
            />
            <Text style={styles.locationText}>
              {locationLoading
                ? t("report.locating")
                : location
                ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
                : t("report.locationUnavailable")}
            </Text>
            {!location && !locationLoading && (
              <Pressable onPress={fetchLocation}>
                <Ionicons name="refresh" size={18} color={theme.tint} />
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: bottomInset + 8 }]}>
        <AnimatedPressable
          style={[
            styles.submitButton,
            (submitting || alreadyReported || reportLoading) && styles.submitDisabled,
          ]}
          onPress={handleSubmit}
          disabled={submitting || alreadyReported || reportLoading}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="send" size={18} color="#fff" />
              <Text style={styles.submitText}>
                {isRejectedReport ? t("event.resubmit") : t("report.submit")}
              </Text>
            </>
          )}
        </AnimatedPressable>
      </View>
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
    ...(isDesktop ? { width: "100%", maxWidth: 760, alignSelf: "center" as const } : {}),
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
    marginBottom: 10,
  },
  photosRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  photoContainer: {
    position: "relative",
  },
  photo: {
    width: 90,
    height: 90,
    borderRadius: 10,
  },
  removePhoto: {
    position: "absolute",
    top: -6,
    right: -6,
  },
  photoActions: {
    flexDirection: "row",
    gap: 8,
  },
  addPhotoButton: {
    width: 90,
    height: 90,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: theme.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  addPhotoText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: theme.tint,
  },
  commentInput: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: theme.text,
    minHeight: 100,
  },
  locationCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 14,
    gap: 8,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: theme.text,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    ...(isDesktop ? { alignItems: "center" as const } : {}),
  },
  submitButton: {
    ...(isDesktop ? { width: "100%" as const, maxWidth: 520 } : {}),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: theme.tint,
    borderRadius: 12,
    paddingVertical: 14,
  },
  submitDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  reportedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.successLight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.success,
    padding: 12,
    marginBottom: 16,
  },
  reportedText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.success,
  },
  rejectedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.dangerLight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.danger,
    padding: 12,
    marginBottom: 16,
  },
  rejectedText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.danger,
  },
});
