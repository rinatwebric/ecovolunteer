import React, { useState, useEffect, useCallback, useMemo } from "react";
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
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Location from "expo-location";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import type { TranslationKey } from "@/lib/i18n";
import { api } from "@/lib/api";
import { consumePendingLocation } from "@/lib/location-store";

const CATEGORIES = [
  "cleanup",
  "planting",
  "recycling",
  "education",
  "wildlife",
  "water",
];

const CATEGORY_LABELS: Record<string, TranslationKey> = {
  cleanup: "category.cleanup",
  planting: "category.planting",
  recycling: "category.recycling",
  education: "category.education",
  wildlife: "category.wildlife",
  water: "category.water",
  default: "category.default",
};

export default function EventFormScreen() {
  const { theme, t, locale } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { eventId } = useLocalSearchParams<{ eventId?: string }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const isEditing = !!eventId;

  const { data: existingEvent } = useQuery({
    queryKey: ["event", eventId],
    queryFn: () => api.getEvent(eventId!),
    enabled: isEditing,
  });

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("cleanup");
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date>(new Date());
  // Web datetime inputs keep raw text locally: committing only fully
  // parseable values to a controlled input makes manual typing impossible
  // (every intermediate invalid string snapped back).
  const [startText, setStartText] = useState("");
  const [endText, setEndText] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [pickerMode, setPickerMode] = useState<"date" | "time">("date");
  const [activeField, setActiveField] = useState<"start" | "end">("start");
  const [error, setError] = useState("");

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/admin");
    }
  };

  useEffect(() => {
    if (existingEvent) {
      setTitle(existingEvent.title);
      setDescription(existingEvent.description);
      setCategory(existingEvent.category);
      setStartDate(new Date(existingEvent.startAt));
      setEndDate(new Date(existingEvent.endAt));
      setLat(existingEvent.lat.toString());
      setLng(existingEvent.lng.toString());
      setAddress(existingEvent.address || "");
    } else if (!isEditing) {
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 86400000);
      const tomorrowEnd = new Date(tomorrow.getTime() + 3600000 * 3);
      setStartDate(tomorrow);
      setEndDate(tomorrowEnd);
    }
  }, [existingEvent, isEditing]);

  useFocusEffect(
    useCallback(() => {
      const picked = consumePendingLocation();
      if (picked) {
        setLat(picked.lat.toFixed(6));
        setLng(picked.lng.toFixed(6));
        setError("");
      }
    }, [])
  );

  useEffect(() => {
    const picked = consumePendingLocation();
    if (picked) {
      setLat(picked.lat.toFixed(6));
      setLng(picked.lng.toFixed(6));
      setError("");
    }
    
    const handleFocus = () => {
      const picked = consumePendingLocation();
      if (picked) {
        setLat(picked.lat.toFixed(6));
        setLng(picked.lng.toFixed(6));
        setError("");
      }
    };
    
    // Polling as a fallback to guarantee updates when returning from map picker on web
    const interval = setInterval(() => {
      const picked = consumePendingLocation();
      if (picked) {
        setLat(picked.lat.toFixed(6));
        setLng(picked.lng.toFixed(6));
        setError("");
      }
    }, 300);
    
    if (Platform.OS === "web") {
      window.addEventListener("focus", handleFocus);
      return () => {
        window.removeEventListener("focus", handleFocus);
        clearInterval(interval);
      };
    }
    return () => clearInterval(interval);
  }, []);

  const formatDateTime = (value: Date) =>
    value.toLocaleString(locale, {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const toInputValue = (value: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
  };

  const parseInputValue = (value: string) => {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  useEffect(() => {
    setStartText(toInputValue(startDate));
  }, [startDate]);

  useEffect(() => {
    setEndText(toInputValue(endDate));
  }, [endDate]);

  const openPicker = (field: "start" | "end") => {
    setActiveField(field);
    setPickerMode("date");
    setShowPicker(true);
  };

  const handlePickerChange = (event: any, selected?: Date) => {
    if (Platform.OS === "android" && event?.type === "dismissed") {
      setShowPicker(false);
      return;
    }
    if (!selected) return;

    if (Platform.OS === "android") {
      const current = activeField === "start" ? startDate : endDate;
      if (pickerMode === "date") {
        const updated = new Date(current);
        updated.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
        if (activeField === "start") setStartDate(updated);
        else setEndDate(updated);
        setPickerMode("time");
        setShowPicker(true);
        return;
      }
      const updated = new Date(current);
      updated.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      if (activeField === "start") setStartDate(updated);
      else setEndDate(updated);
      setShowPicker(false);
      return;
    }

    if (activeField === "start") setStartDate(selected);
    else setEndDate(selected);
    setShowPicker(false);
  };

  const handleSave = async () => {
    setError("");
    if (!title.trim() || !description.trim()) {
      setError(t("error.requiredFields"));
      return;
    }

    const startAtDate = startDate;
    const endAtDate = endDate;
    if (Number.isNaN(startAtDate.getTime()) || Number.isNaN(endAtDate.getTime())) {
      setError(t("form.invalidDateTime"));
      return;
    }
    if (
      Platform.OS === "web" &&
      (!parseInputValue(startText) || !parseInputValue(endText))
    ) {
      setError(t("form.invalidDateTimeFormat"));
      return;
    }
    const now = new Date();
    if (!isEditing && startAtDate.getTime() < now.getTime()) {
      setError(t("form.startInFutureOnly"));
      return;
    }
    if (endAtDate.getTime() <= startAtDate.getTime()) {
      setError(t("form.endAfterStart"));
      return;
    }
    const latValue = parseFloat(lat);
    const lngValue = parseFloat(lng);
    if (
      !Number.isFinite(latValue) ||
      !Number.isFinite(lngValue) ||
      latValue < -90 ||
      latValue > 90 ||
      lngValue < -180 ||
      lngValue > 180
    ) {
      setError(t("form.locationRequired"));
      return;
    }

    setSaving(true);
    try {
      const data = {
        title: title.trim(),
        description: description.trim(),
        category,
        startAt: startDate.toISOString(),
        endAt: endDate.toISOString(),
        lat: latValue,
        lng: lngValue,
        address: address.trim() || null,
      };

      if (isEditing) {
        await api.adminUpdateEvent(eventId!, data);
      } else {
        await api.adminCreateEvent(data);
      }

      qc.invalidateQueries({ queryKey: ["events"] });
      qc.invalidateQueries({ queryKey: ["events-map"] });
      if (isEditing) {
        qc.invalidateQueries({ queryKey: ["event", eventId] });
      }
      handleGoBack();
    } catch (err: any) {
      setError(err.message || t("form.saveEventFailed"));
    }
    setSaving(false);
  };

  const handleDetectLocation = async () => {
    setLocationLoading(true);
    setError("");

    if (Platform.OS === "web") {
      if (!navigator.geolocation) {
        setError(t("form.geolocationUnsupported"));
        setLocationLoading(false);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLat(position.coords.latitude.toFixed(6));
          setLng(position.coords.longitude.toFixed(6));
          setLocationLoading(false);
        },
        (error) => {
          console.error("Web geolocation error:", error);
          let errMsg = t("form.locationFailedShort");
          if (error.code === error.PERMISSION_DENIED) {
            errMsg = t("form.geoPermissionDenied");
          } else if (error.code === error.POSITION_UNAVAILABLE) {
            errMsg = t("form.geoUnavailable");
          } else if (error.code === error.TIMEOUT) {
            errMsg = t("form.geoTimeout");
          }
          setError(`${errMsg} (${error.message || `${t("common.error")} ${error.code}`})`);
          setLocationLoading(false);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
      return;
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError(t("form.locationPermissionNeeded"));
        setLocationLoading(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLat(pos.coords.latitude.toFixed(6));
      setLng(pos.coords.longitude.toFixed(6));
    } catch (err: any) {
      setError(t("form.locationFailedWithDetail", { detail: String(err?.message || err) }));
    }
    setLocationLoading(false);
  };

  const handlePickOnMap = () => {
    router.push({
      pathname: "/admin/location-picker",
      params: { lat, lng },
    });
  };

  const handleDelete = async () => {
    if (Platform.OS === "web") {
      const confirmDelete = window.confirm(t("form.deleteConfirmMessage"));
      if (!confirmDelete) return;
      
      setDeleting(true);
      try {
        await api.adminDeleteEvent(eventId!);
        qc.invalidateQueries({ queryKey: ["events"] });
        qc.invalidateQueries({ queryKey: ["events-map"] });
        qc.invalidateQueries({ queryKey: ["event", eventId] });
        handleGoBack();
      } catch {
        setError(t("form.deleteFailed"));
      }
      setDeleting(false);
      return;
    }

    Alert.alert(
      t("form.deleteEvent"),
      t("form.deleteConfirmMessage"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await api.adminDeleteEvent(eventId!);
              qc.invalidateQueries({ queryKey: ["events"] });
              qc.invalidateQueries({ queryKey: ["events-map"] });
              qc.invalidateQueries({ queryKey: ["event", eventId] });
              handleGoBack();
            } catch {
              setError(t("form.deleteFailed"));
            }
            setDeleting(false);
          },
        },
      ]
    );
  };

  const topInset = Platform.OS === "web" ? 0 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: topInset }]}>
        <Pressable style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>
          {isEditing ? t("form.editTitle") : t("form.newTitle")}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 80 }]}
        keyboardShouldPersistTaps="handled"
      >
        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={theme.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
        
        <View style={styles.field}>
          <Text style={styles.label}>{t("form.titleLabel")}</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder={t("form.eventTitlePlaceholder")}
            placeholderTextColor={theme.textSecondary}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("form.descriptionLabel")}</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder={t("form.eventDescriptionPlaceholder")}
            placeholderTextColor={theme.textSecondary}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("form.categoryLabel")}</Text>
          <View style={styles.categoryRow}>
            {CATEGORIES.map((c) => (
              <Pressable
                key={c}
                style={[styles.categoryChip, category === c && styles.categoryChipActive]}
                onPress={() => setCategory(c)}
              >
                <Text
                  style={[styles.categoryChipText, category === c && styles.categoryChipTextActive]}
                >
                  {t((CATEGORY_LABELS[c] || "category.default") as TranslationKey)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("form.startsAtLabel")}</Text>
          {Platform.OS === "web" ? (
            <TextInput
              style={styles.input}
              value={startText}
              onChangeText={(value) => {
                setStartText(value);
                const parsed = parseInputValue(value);
                if (parsed) setStartDate(parsed);
              }}
              onBlur={() => {
                const parsed = parseInputValue(startText);
                setStartText(toInputValue(parsed ?? startDate));
              }}
              placeholder={t("form.datetimePlaceholder")}
              placeholderTextColor={theme.textSecondary}
            />
          ) : (
            <Pressable style={styles.dateField} onPress={() => openPicker("start")}>
              <Ionicons name="calendar-outline" size={18} color={theme.tint} />
              <Text style={styles.dateFieldText}>{formatDateTime(startDate)}</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("form.endsAtLabel")}</Text>
          {Platform.OS === "web" ? (
            <TextInput
              style={styles.input}
              value={endText}
              onChangeText={(value) => {
                setEndText(value);
                const parsed = parseInputValue(value);
                if (parsed) setEndDate(parsed);
              }}
              onBlur={() => {
                const parsed = parseInputValue(endText);
                setEndText(toInputValue(parsed ?? endDate));
              }}
              placeholder={t("form.datetimePlaceholder")}
              placeholderTextColor={theme.textSecondary}
            />
          ) : (
            <Pressable style={styles.dateField} onPress={() => openPicker("end")}>
              <Ionicons name="calendar-outline" size={18} color={theme.tint} />
              <Text style={styles.dateFieldText}>{formatDateTime(endDate)}</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("form.locationLabel")}</Text>
          <View style={styles.locationRow}>
            <View style={styles.locationInfo}>
              <Ionicons name="location-outline" size={18} color={theme.tint} />
              <Text style={styles.locationText}>
                {Number.isFinite(parseFloat(lat)) && Number.isFinite(parseFloat(lng))
                  ? `${parseFloat(lat).toFixed(6)}, ${parseFloat(lng).toFixed(6)}`
                  : t("form.locationNotSet")}
              </Text>
            </View>
            <View style={styles.locationActions}>
              <Pressable
                style={[styles.locationButton, locationLoading && styles.locationButtonDisabled]}
                onPress={handleDetectLocation}
                disabled={locationLoading}
              >
                {locationLoading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="locate-outline" size={16} color="#fff" />
                    <Text style={styles.locationButtonText}>{t("form.detect")}</Text>
                  </>
                )}
              </Pressable>
              <Pressable style={styles.locationButtonSecondary} onPress={handlePickOnMap}>
                <Ionicons name="map-outline" size={16} color={theme.tint} />
                <Text style={styles.locationButtonSecondaryText}>{t("form.onMap")}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("form.addressLabel")}</Text>
          <TextInput
            style={styles.input}
            value={address}
            onChangeText={setAddress}
            placeholder={t("form.addressPlaceholder")}
            placeholderTextColor={theme.textSecondary}
          />
        </View>

        {isEditing && (
          <Pressable style={styles.deleteButton} onPress={handleDelete} disabled={deleting}>
            {deleting ? (
              <ActivityIndicator size="small" color={theme.danger} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={18} color={theme.danger} />
                <Text style={styles.deleteText}>{t("form.deleteEvent")}</Text>
              </>
            )}
          </Pressable>
        )}
      </ScrollView>

      {showPicker && Platform.OS !== "web" && (
        <DateTimePicker
          value={activeField === "start" ? startDate : endDate}
          mode={Platform.OS === "ios" ? "datetime" : pickerMode}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          minimumDate={activeField === "start" ? new Date() : startDate}
          onChange={handlePickerChange}
        />
      )}

      <View style={[styles.bottomBar, { paddingBottom: bottomInset + 8 }]}>
        <Pressable
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.saveText}>
              {isEditing ? t("form.saveChanges") : t("form.createEvent")}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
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
  },
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
    marginBottom: 6,
  },
  input: {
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
  dateField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateFieldText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: theme.text,
  },
  textArea: {
    minHeight: 80,
  },
  categoryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
  },
  categoryChipActive: {
    backgroundColor: theme.tint,
    borderColor: theme.tint,
  },
  categoryChipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
  },
  categoryChipTextActive: {
    color: "#fff",
  },
  rowFields: {
    flexDirection: "row",
    gap: 12,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: theme.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  locationInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  locationActions: {
    gap: 6,
  },
  locationText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: theme.text,
  },
  locationButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.tint,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locationButtonDisabled: {
    opacity: 0.7,
  },
  locationButtonText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  locationButtonSecondary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.surfaceSecondary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locationButtonSecondaryText: {
    color: theme.tint,
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    marginTop: 8,
  },
  deleteText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: theme.danger,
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
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.dangerLight,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.danger,
    flex: 1,
  },
  saveButton: {
    backgroundColor: theme.tint,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
});
