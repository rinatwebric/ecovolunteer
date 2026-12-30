import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";
import type { TranslationKey } from "@/lib/i18n";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Enter } from "@/components/Enter";
import { AnimatedPressable } from "@/components/AnimatedPressable";

const AVATAR_TINTS: [string, string][] = [
  ["#E8F5EE", "#2D9F6F"],
  ["#E0F2FE", "#0369A1"],
  ["#FEF3C7", "#B45309"],
  ["#FCE7F3", "#BE185D"],
  ["#EDE9FE", "#6D28D9"],
  ["#CCFBF1", "#0F766E"],
];

const tintForName = (name: string): [string, string] => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
};

const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

const PERIODS: { key: string; labelKey: TranslationKey }[] = [
  { key: "week", labelKey: "leaderboard.periodWeek" },
  { key: "month", labelKey: "leaderboard.periodMonth" },
  { key: "all", labelKey: "leaderboard.periodAll" },
];

function LeaderRow({ item, index, isMe }: { item: any; index: number; isMe?: boolean }) {
  const { theme, t } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const rank = index + 1;
  const isTop3 = rank <= 3;
  const medalColors = ["#FFD700", "#C0C0C0", "#CD7F32"];
  const [tintBg, tintText] = tintForName(item.name || "");

  return (
    <View style={[styles.row, isTop3 && styles.rowTop3, isMe && styles.rowMe]}>
      <View
        style={[
          styles.rankBadge,
          isTop3 && { backgroundColor: medalColors[rank - 1] },
        ]}
      >
        <Text style={[styles.rankText, isTop3 && styles.rankTextTop3]}>
          {rank}
        </Text>
      </View>
      {item.avatarUrl ? (
        <Image source={{ uri: item.avatarUrl }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatarPlaceholder, { backgroundColor: tintBg }]}>
          <Text style={[styles.avatarInitials, { color: tintText }]}>
            {initialsOf(item.name || "?")}
          </Text>
        </View>
      )}
      <View style={styles.rowContent}>
        <Text style={styles.rowName} numberOfLines={1}>
          {item.name}
        </Text>
        {isMe ? <Text style={styles.youLabel}>{t("leaderboard.you")}</Text> : null}
      </View>
      <View style={styles.pointsBadge}>
        <Ionicons name="star" size={14} color={theme.accent} />
        <Text style={styles.pointsText}>{item.points}</Text>
      </View>
    </View>
  );
}

export default function LeaderboardScreen() {
  const { theme, t } = usePreferences();
  const { isDesktop } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState("all");
  const { user } = useAuth();

  const { data: leaders, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["leaderboard", period],
    queryFn: () => api.getLeaderboard(period),
  });

  const topInset = Platform.OS === "web" ? 0 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={[styles.header, isDesktop && styles.wideBlock]}>
        <Text style={styles.headerTitle}>{t("leaderboard.title")}</Text>
        {user && (
          <View style={styles.myPoints}>
            <Ionicons name="star" size={16} color={theme.accent} />
            <Text style={styles.myPointsText}>{t("leaderboard.myPoints", { points: user.pointsTotal })}</Text>
          </View>
        )}
      </View>

      <View style={[styles.periodRow, isDesktop && styles.wideBlock]}>
        {PERIODS.map((p) => (
          <AnimatedPressable
            key={p.key}
            accessibilityRole="button"
            accessibilityState={{ selected: period === p.key }}
            aria-pressed={Platform.OS === "web" ? period === p.key : undefined}
            pressedScale={0.92}
            style={[
              styles.periodChip,
              p.key === "all" && styles.periodChipAll,
              isDesktop && styles.periodChipDesktop,
              period === p.key && styles.periodChipActive,
            ]}
            onPress={() => setPeriod(p.key)}
          >
            <Text
              style={[
                styles.periodText,
                period === p.key && styles.periodTextActive,
              ]}
            >
              {t(p.labelKey)}
            </Text>
          </AnimatedPressable>
        ))}
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.tint} />
        </View>
      ) : (
        <FlatList
          data={leaders || []}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <Enter delay={Math.min(index, 8) * 45}>
              <LeaderRow item={item} index={index} isMe={!!user && item.id === user.id} />
            </Enter>
          )}
          contentContainerStyle={[styles.listContent, isDesktop && styles.listContentDesktop]}
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={theme.tint}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="trophy-outline" size={48} color={theme.tabIconDefault} />
              <Text style={styles.emptyTitle}>{t("leaderboard.emptyTitle")}</Text>
              <Text style={styles.emptySubtitle}>{t("leaderboard.emptySubtitle")}</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: theme.text,
  },
  myPoints: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    backgroundColor: theme.warningLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 6,
  },
  myPointsText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: theme.warning,
  },
  periodRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginTop: 12,
    marginBottom: 8,
    gap: 8,
  },
  periodChipDesktop: {
    maxWidth: 150,
  },
  wideBlock: {
    width: "100%",
    maxWidth: 820,
    alignSelf: "center",
  },
  listContentDesktop: {
    width: "100%",
    maxWidth: 820,
    alignSelf: "center",
    paddingBottom: 40,
  },
  periodChip: {
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: "center",
  },
  periodChipAll: {
    minWidth: 100,
  },
  periodChipActive: {
    backgroundColor: theme.primaryButton,
    borderColor: theme.primaryButton,
  },
  periodText: {
    textAlign: "center",
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
  },
  periodTextActive: {
    color: "#fff",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: theme.border,
  },
  rowTop3: {
    borderColor: theme.tintLight,
  },
  rowMe: {
    borderColor: theme.tint,
    borderWidth: 1.5,
  },
  youLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: theme.tint,
    marginTop: 1,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
  },
  avatarInitials: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  rankText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    color: theme.textSecondary,
  },
  rankTextTop3: {
    color: "#fff",
  },
  avatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  rowContent: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
  },
  pointsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: theme.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pointsText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: theme.warning,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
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
});
