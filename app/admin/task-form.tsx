import React, { useState, useMemo } from "react";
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
import { useQueryClient, useQuery } from "@tanstack/react-query";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";
import { api } from "@/lib/api";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export default function TaskFormScreen() {
  const { theme, t } = usePreferences();
  const { isDesktop } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme, isDesktop), [theme, isDesktop]);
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
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [alertDialog, setAlertDialog] = useState<{ title: string; message: string } | null>(null);

  const handleCreateTask = async () => {
    if (!title.trim() || !description.trim()) {
      setAlertDialog({ title: t("common.error"), message: t("task.fillAllFields") });
      return;
    }
    const pts = parseInt(points);
    if (isNaN(pts) || pts <= 0) {
      setAlertDialog({ title: t("common.error"), message: t("task.pointsPositive") });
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
      setAlertDialog({ title: t("common.error"), message: err.message || t("task.createFailed") });
    }
    setSaving(false);
  };

  const handleDeleteTask = (taskId: string) => {
    setPendingDeleteId(taskId);
    setShowDeleteConfirm(true);
  };

  const doDeleteTask = async () => {
    const taskId = pendingDeleteId;
    setShowDeleteConfirm(false);
    setPendingDeleteId(null);
    if (!taskId) return;
    try {
      await api.adminDeleteTask(taskId);
      qc.invalidateQueries({ queryKey: ["event-tasks", eventId] });
    } catch (err: any) {
      setAlertDialog({ title: t("common.error"), message: err?.message || t("task.deleteFailed") });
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
    <View style={styles.container}>
      <ConfirmDialog
        visible={showDeleteConfirm}
        title={t("task.deleteConfirmTitle")}
        message={t("task.deleteConfirmMessage")}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        destructive
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={doDeleteTask}
      />
      <ConfirmDialog
        visible={!!alertDialog}
        title={alertDialog?.title ?? ""}
        message={alertDialog?.message}
        confirmLabel={t("common.ok")}
        onConfirm={() => setAlertDialog(null)}
      />
      <View style={[styles.topBar, { paddingTop: topInset }]}>
        <Pressable style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          {t("task.tasksFor", { title: eventTitle || t("task.eventFallback") })}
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
          <Text style={styles.formTitle}>{t("task.addTitle")}</Text>

          <View style={styles.field}>
            <Text style={styles.label}>{t("common.name")}</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder={t("task.namePlaceholder")}
              placeholderTextColor={theme.textSecondary}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t("common.description")}</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder={t("task.descriptionPlaceholder")}
              placeholderTextColor={theme.textSecondary}
              multiline
              textAlignVertical="top"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t("task.pointsLabel")}</Text>
            <TextInput
              style={styles.input}
              value={points}
              onChangeText={setPoints}
              placeholder="10"
              placeholderTextColor={theme.textSecondary}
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
              <Text style={styles.addButtonText}>{t("task.add")}</Text>
            </>
          )}
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>{t("task.listTitle")}</Text>
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={theme.tint}
          style={{ marginTop: 20 }}
        />
      ) : !existingTasks || existingTasks.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="list-outline" size={36} color={theme.tabIconDefault} />
          <Text style={styles.emptyText}>{t("task.noTasksYet")}</Text>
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
                <Ionicons name="star" size={12} color={theme.accent} />
                <Text style={styles.taskPointsText}>{t("common.points", { points: task.points })}</Text>
              </View>
            </View>
              <Pressable
                style={styles.deleteTaskButton}
                onPress={() => handleDeleteTask(task.id)}
              >
                <Ionicons name="trash-outline" size={18} color={theme.danger} />
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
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
  formCard: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
    marginBottom: 12,
  },
  field: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: theme.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: theme.text,
  },
  textArea: {
    minHeight: 60,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: theme.tint,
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
    color: theme.text,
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
    color: theme.textSecondary,
  },
  taskCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.border,
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
  },
  taskDescription: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 2,
  },
  taskPointsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginTop: 6,
    alignSelf: "flex-start",
    backgroundColor: theme.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  taskPointsText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: theme.warning,
  },
  deleteTaskButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
});
