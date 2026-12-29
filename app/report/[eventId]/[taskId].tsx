import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Platform,
  Alert,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { Image } from "expo-image";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { AnimatedPressable } from "@/components/AnimatedPressable";

export default function ReportScreen() {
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
      Alert.alert("Отчет уже отправлен", "Повторная отправка недоступна");
      return;
    }
    if (photos.length === 0) {
      Alert.alert("Нужно", "Добавьте хотя бы одно фото");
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
      if (Platform.OS === "web") {
        // Alert callbacks are unreliable on web; navigate directly.
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace(`/event/${eventId}`);
        }
      } else {
        Alert.alert("Готово", "Отчёт отправлен на проверку", [
          { text: "ОК", onPress: () => router.back() },
        ]);
      }
    } catch (err: any) {
      Alert.alert("Ошибка", err.message || "Не удалось отправить отчёт");
    }
    setSubmitting(false);
  };

  const topInset = Platform.OS === "web" ? 0 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: topInset }]}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>Отправка отчёта</Text>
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
            <Ionicons name="alert-circle" size={18} color={Colors.light.danger} />
            <Text style={styles.rejectedText}>
              Отчет отклонен
              {existingReport.moderationReason
                ? `: ${existingReport.moderationReason}`
                : ""}
              . Можно отправить заново.
            </Text>
          </View>
        )}
        {alreadyReported && (
          <View style={styles.reportedBanner}>
            <Ionicons name="checkmark-circle" size={18} color={Colors.light.success} />
            <Text style={styles.reportedText}>
              {existingReport.moderationStatus === "approved"
                ? "Отчет по этому заданию одобрен."
                : "Отчет по этому заданию уже отправлен."}
            </Text>
          </View>
        )}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Фото (1–3)</Text>
          <View style={styles.photosRow}>
            {photos.map((uri, i) => (
              <View key={i} style={styles.photoContainer}>
                <Image source={{ uri }} style={styles.photo} />
                <Pressable
                  style={styles.removePhoto}
                  onPress={() => removePhoto(i)}
                >
                  <Ionicons name="close-circle" size={22} color={Colors.light.danger} />
                </Pressable>
              </View>
            ))}
            {photos.length < 3 && (
              <View style={styles.photoActions}>
                <Pressable style={styles.addPhotoButton} onPress={pickPhoto}>
                  <Ionicons name="images-outline" size={24} color={Colors.light.tint} />
                  <Text style={styles.addPhotoText}>Галерея</Text>
                </Pressable>
                {Platform.OS !== "web" && (
                  <Pressable style={styles.addPhotoButton} onPress={takePhoto}>
                    <Ionicons name="camera-outline" size={24} color={Colors.light.tint} />
                    <Text style={styles.addPhotoText}>Камера</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Комментарий</Text>
          <TextInput
            style={styles.commentInput}
            value={comment}
            onChangeText={setComment}
            placeholder="Опишите, что вы сделали..."
            placeholderTextColor={Colors.light.textSecondary}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Местоположение</Text>
          <View style={styles.locationCard}>
            <Ionicons
              name="location"
              size={20}
              color={location ? Colors.light.success : Colors.light.textSecondary}
            />
            <Text style={styles.locationText}>
              {locationLoading
                ? "Определяем местоположение..."
                : location
                ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
                : "Местоположение недоступно"}
            </Text>
            {!location && !locationLoading && (
              <Pressable onPress={fetchLocation}>
                <Ionicons name="refresh" size={18} color={Colors.light.tint} />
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
                {isRejectedReport ? "Отправить заново" : "Отправить отчёт"}
              </Text>
            </>
          )}
        </AnimatedPressable>
      </View>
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
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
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
    borderColor: Colors.light.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  addPhotoText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: Colors.light.tint,
  },
  commentInput: {
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
    minHeight: 100,
  },
  locationCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: 14,
    gap: 8,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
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
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.light.tint,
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
    backgroundColor: Colors.light.successLight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.success,
    padding: 12,
    marginBottom: 16,
  },
  reportedText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.success,
  },
  rejectedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.light.dangerLight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.danger,
    padding: 12,
    marginBottom: 16,
  },
  rejectedText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.danger,
  },
});
