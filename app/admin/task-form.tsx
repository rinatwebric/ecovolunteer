import React, { useState } from "react";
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
import { useQueryClient, useQuery } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";

export default function TaskFormScreen() {
  const { eventId, eventTitle } = useLocalSearchParams<{
    eventId: string;
    eventTitle?: string;
  }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();

  const { data: existingTasks, isLoading } = useQuery({
    queryKey: ["event-tasks", eventId],
    queryFn: () => api.getEventTasks(eventId!),
    enabled: !!eventId,
  });

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [points, setPoints] = useState("10");
  const [saving, setSaving] = useState(false);

  const handleCreateTask = async () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert("Ошибка", "Пожалуйста, заполните все поля");
      return;
    }
    const pts = parseInt(points);
    if (isNaN(pts) || pts <= 0) {
      Alert.alert("Ошибка", "Баллы должны быть положительным числом");
      return;
    }
    setSaving(true);
    try {
      await api.adminCreateTask({
        eventId: eventId!,
        title: title.trim(),
        description: description.trim(),
        points: pts,
      });
      setTitle("");
      setDescription("");
      setPoints("10");
      qc.invalidateQueries({ queryKey: ["event-tasks", eventId] });
    } catch (err: any) {
      Alert.alert("Ошибка", err.message || "Не удалось создать задание");
    }
    setSaving(false);
  };

  const handleDeleteTask = async (taskId: string) => {
    const doDelete = async () => {
      try {
        await api.adminDeleteTask(taskId);
        qc.invalidateQueries({ queryKey: ["event-tasks", eventId] });
      } catch (err: any) {
        Alert.alert("Ошибка", err?.message || "Не удалось удалить задание");
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("Удалить задание?")) {
        await doDelete();
      }
      return;
    }

    Alert.alert("Удалить задание", "Вы уверены?", [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: doDelete,
      },
    ]);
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
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: topInset }]}>
        <Pressable style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="arrow-back" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          Задания: {eventTitle || "Событие"}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomInset + 20 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Добавить задание</Text>

          <View style={styles.field}>
            <Text style={styles.label}>Название</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Название задания"
              placeholderTextColor={Colors.light.textSecondary}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Описание</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder="Описание задания"
              placeholderTextColor={Colors.light.textSecondary}
              multiline
              textAlignVertical="top"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Баллы</Text>
            <TextInput
              style={styles.input}
              value={points}
              onChangeText={setPoints}
              placeholder="10"
              placeholderTextColor={Colors.light.textSecondary}
              keyboardType="number-pad"
            />
          </View>

          <Pressable
            style={[styles.addButton, saving && styles.addButtonDisabled]}
            onPress={handleCreateTask}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.addButtonText}>Добавить</Text>
            </>
          )}
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Список заданий</Text>
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={Colors.light.tint}
          style={{ marginTop: 20 }}
        />
      ) : !existingTasks || existingTasks.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="list-outline" size={36} color={Colors.light.tabIconDefault} />
          <Text style={styles.emptyText}>Заданий пока нет</Text>
        </View>
      ) : (
        existingTasks.map((task: any) => (
            <View key={task.id} style={styles.taskCard}>
              <View style={styles.taskContent}>
                <Text style={styles.taskTitle}>{task.title}</Text>
                <Text style={styles.taskDescription} numberOfLines={2}>
                  {task.description}
                </Text>
              <View style={styles.taskPointsBadge}>
                <Ionicons name="star" size={12} color={Colors.light.accent} />
                <Text style={styles.taskPointsText}>{task.points} баллов</Text>
              </View>
            </View>
              <Pressable
                style={styles.deleteTaskButton}
                onPress={() => handleDeleteTask(task.id)}
              >
                <Ionicons name="trash-outline" size={18} color={Colors.light.danger} />
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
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
  formCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.light.border,
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginBottom: 12,
  },
  field: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: Colors.light.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
  },
  textArea: {
    minHeight: 60,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.light.tint,
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 4,
  },
  addButtonDisabled: {
    opacity: 0.7,
  },
  addButtonText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginBottom: 10,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  taskCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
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
    marginTop: 6,
    alignSelf: "flex-start",
    backgroundColor: Colors.light.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  taskPointsText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.warning,
  },
  deleteTaskButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
});
