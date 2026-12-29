import React, { useState, useEffect, useCallback } from "react";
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
import Colors from "@/constants/colors";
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

const CATEGORY_LABELS: Record<string, string> = {
  cleanup: "Уборка",
  planting: "Посадка",
  recycling: "Переработка",
  education: "Образование",
  wildlife: "Дикая природа",
  water: "Вода",
};

export default function EventFormScreen() {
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
    value.toLocaleString("ru-RU", {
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
      setError("Пожалуйста, заполните все обязательные поля");
      return;
    }

    const startAtDate = startDate;
    const endAtDate = endDate;
    if (Number.isNaN(startAtDate.getTime()) || Number.isNaN(endAtDate.getTime())) {
      setError("Укажите корректные дату и время");
      return;
    }
    if (
      Platform.OS === "web" &&
      (!parseInputValue(startText) || !parseInputValue(endText))
    ) {
      setError("Укажите корректные дату и время в формате ГГГГ-ММ-ДДTЧЧ:мм");
      return;
    }
    const now = new Date();
    if (!isEditing && startAtDate.getTime() < now.getTime()) {
      setError("Дата начала должна быть в будущем");
      return;
    }
    if (endAtDate.getTime() <= startAtDate.getTime()) {
      setError("Дата окончания должна быть позже начала");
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
      setError("Укажите место: нажмите «Определить» или выберите его «На карте»");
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
      setError(err.message || "Не удалось сохранить событие");
    }
    setSaving(false);
  };

  const handleDetectLocation = async () => {
    setLocationLoading(true);
    setError("");

    if (Platform.OS === "web") {
      if (!navigator.geolocation) {
        setError("Геолокация не поддерживается вашим браузером");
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
          let errMsg = "Не удалось определить местоположение";
          if (error.code === error.PERMISSION_DENIED) {
            errMsg = "Разрешение на доступ к геоданным отклонено. Разрешите доступ к местоположению в настройках браузера/сайта.";
          } else if (error.code === error.POSITION_UNAVAILABLE) {
            errMsg = "Службы геолокации недоступны или отключены в вашей системе.";
          } else if (error.code === error.TIMEOUT) {
            errMsg = "Истекло время ожидания при запросе местоположения.";
          }
          setError(`${errMsg} (${error.message || 'Ошибка ' + error.code})`);
          setLocationLoading(false);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
      return;
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Нужно разрешение на доступ к геолокации");
        setLocationLoading(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLat(pos.coords.latitude.toFixed(6));
      setLng(pos.coords.longitude.toFixed(6));
    } catch (err: any) {
      setError(`Не удалось определить местоположение: ${err?.message || err}`);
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
      const confirmDelete = window.confirm("Вы уверены? Это также удалит все задания и отчеты.");
      if (!confirmDelete) return;
      
      setDeleting(true);
      try {
        await api.adminDeleteEvent(eventId!);
        qc.invalidateQueries({ queryKey: ["events"] });
        qc.invalidateQueries({ queryKey: ["events-map"] });
        qc.invalidateQueries({ queryKey: ["event", eventId] });
        handleGoBack();
      } catch {
        setError("Не удалось удалить событие");
      }
      setDeleting(false);
      return;
    }

    Alert.alert(
      "Удалить событие",
      "Вы уверены? Это также удалит все задания и отчеты.",
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Удалить",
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
              setError("Не удалось удалить событие");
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
          <Ionicons name="arrow-back" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>
          {isEditing ? "Редактировать событие" : "Новое событие"}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 80 }]}
        keyboardShouldPersistTaps="handled"
      >
        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={Colors.light.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
        
        <View style={styles.field}>
          <Text style={styles.label}>Название *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Название события"
            placeholderTextColor={Colors.light.textSecondary}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Описание *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="Описание события"
            placeholderTextColor={Colors.light.textSecondary}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Категория</Text>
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
                  {CATEGORY_LABELS[c] || c}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Начало *</Text>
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
              placeholder="ГГГГ-ММ-ДДTЧЧ:мм"
              placeholderTextColor={Colors.light.textSecondary}
            />
          ) : (
            <Pressable style={styles.dateField} onPress={() => openPicker("start")}>
              <Ionicons name="calendar-outline" size={18} color={Colors.light.tint} />
              <Text style={styles.dateFieldText}>{formatDateTime(startDate)}</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Окончание *</Text>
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
              placeholder="ГГГГ-ММ-ДДTЧЧ:мм"
              placeholderTextColor={Colors.light.textSecondary}
            />
          ) : (
            <Pressable style={styles.dateField} onPress={() => openPicker("end")}>
              <Ionicons name="calendar-outline" size={18} color={Colors.light.tint} />
              <Text style={styles.dateFieldText}>{formatDateTime(endDate)}</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Место *</Text>
          <View style={styles.locationRow}>
            <View style={styles.locationInfo}>
              <Ionicons name="location-outline" size={18} color={Colors.light.tint} />
              <Text style={styles.locationText}>
                {Number.isFinite(parseFloat(lat)) && Number.isFinite(parseFloat(lng))
                  ? `${parseFloat(lat).toFixed(6)}, ${parseFloat(lng).toFixed(6)}`
                  : "Местоположение не задано"}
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
                    <Text style={styles.locationButtonText}>Определить</Text>
                  </>
                )}
              </Pressable>
              <Pressable style={styles.locationButtonSecondary} onPress={handlePickOnMap}>
                <Ionicons name="map-outline" size={16} color={Colors.light.tint} />
                <Text style={styles.locationButtonSecondaryText}>На карте</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Адрес</Text>
          <TextInput
            style={styles.input}
            value={address}
            onChangeText={setAddress}
            placeholder="Улица, город"
            placeholderTextColor={Colors.light.textSecondary}
          />
        </View>

        {isEditing && (
          <Pressable style={styles.deleteButton} onPress={handleDelete} disabled={deleting}>
            {deleting ? (
              <ActivityIndicator size="small" color={Colors.light.danger} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={18} color={Colors.light.danger} />
                <Text style={styles.deleteText}>Удалить событие</Text>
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
              {isEditing ? "Сохранить изменения" : "Создать событие"}
            </Text>
          )}
        </Pressable>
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
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    marginBottom: 6,
  },
  input: {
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
  dateField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.light.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateFieldText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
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
    backgroundColor: Colors.light.surface,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  categoryChipActive: {
    backgroundColor: Colors.light.tint,
    borderColor: Colors.light.tint,
  },
  categoryChipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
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
    backgroundColor: Colors.light.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.light.border,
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
    color: Colors.light.text,
  },
  locationButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.tint,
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
    backgroundColor: Colors.light.surfaceSecondary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locationButtonSecondaryText: {
    color: Colors.light.tint,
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
    color: Colors.light.danger,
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
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.dangerLight,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.danger,
    flex: 1,
  },
  saveButton: {
    backgroundColor: Colors.light.tint,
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
