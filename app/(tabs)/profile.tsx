import React, { useState } from "react";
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
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { getApiUrl } from "@/lib/query-client";

const STATUS_COLORS: Record<string, string> = {
  pending: Colors.light.pending,
  approved: Colors.light.approved,
  rejected: Colors.light.rejected,
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, refreshUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editCity, setEditCity] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: reports, isLoading: reportsLoading } = useQuery({
    queryKey: ["my-reports"],
    queryFn: () => api.getMyReports(),
    enabled: !!user,
  });

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: topInset }]}>
        <View style={styles.authPrompt}>
          <Ionicons name="person-circle-outline" size={64} color={Colors.light.tabIconDefault} />
          <Text style={styles.authTitle}>Sign in to continue</Text>
          <Text style={styles.authSubtitle}>
            Track your eco-volunteer progress
          </Text>
          <Pressable
            style={styles.authButton}
            onPress={() => router.push("/auth")}
          >
            <Text style={styles.authButtonText}>Sign In</Text>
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
        const formData = new FormData();
        if (Platform.OS === "web") {
          const response = await fetch(uri);
          const blob = await response.blob();
          formData.append("avatar", blob, "avatar.jpg");
        } else {
          const file = new File(uri);
          formData.append("avatar", file as any);
        }
        const baseUrl = getApiUrl();
        await expoFetch(`${baseUrl}api/profile/avatar`, {
          method: "POST",
          credentials: "include",
          body: formData,
        });
        await refreshUser();
      }
    } catch (err) {
      console.error("Avatar upload error:", err);
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await api.updateProfile({ name: editName, city: editCity });
      await refreshUser();
      setEditing(false);
    } catch {
      Alert.alert("Error", "Failed to update profile");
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
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.profileHeader}>
          <Pressable onPress={handlePickAvatar} style={styles.avatarContainer}>
            {user.avatarUrl ? (
              <Image
                source={{ uri: `${getApiUrl()}${user.avatarUrl.replace(/^\//, "")}` }}
                style={styles.avatar}
              />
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
                placeholder="Name"
                placeholderTextColor={Colors.light.textSecondary}
              />
              <TextInput
                style={styles.editInput}
                value={editCity}
                onChangeText={setEditCity}
                placeholder="City"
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
                <Text style={styles.editProfileText}>Edit profile</Text>
              </Pressable>
            </>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Ionicons name="star" size={20} color={Colors.light.accent} />
            <Text style={styles.statValue}>{user.pointsTotal}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="calendar" size={20} color={Colors.light.tint} />
            <Text style={styles.statValue}>{user.pointsWeek}</Text>
            <Text style={styles.statLabel}>This Week</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="trending-up" size={20} color={Colors.light.success} />
            <Text style={styles.statValue}>{user.pointsMonth}</Text>
            <Text style={styles.statLabel}>This Month</Text>
          </View>
        </View>

        {user.isAdmin && (
          <Pressable
            style={styles.adminButton}
            onPress={() => router.push("/admin")}
          >
            <Ionicons name="shield-checkmark" size={20} color="#fff" />
            <Text style={styles.adminButtonText}>Admin Panel</Text>
            <Ionicons name="chevron-forward" size={18} color="#fff" />
          </Pressable>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>My Reports</Text>
          {reportsLoading ? (
            <ActivityIndicator
              size="small"
              color={Colors.light.tint}
              style={{ marginTop: 20 }}
            />
          ) : !reports || reports.length === 0 ? (
            <View style={styles.emptyReports}>
              <Ionicons name="document-text-outline" size={36} color={Colors.light.tabIconDefault} />
              <Text style={styles.emptyText}>No reports yet</Text>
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
                    {r.moderationStatus}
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
                    Reason: {r.moderationReason}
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
          <Text style={styles.logoutText}>Sign Out</Text>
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
    textTransform: "capitalize",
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
