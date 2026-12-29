import React, { useState, useEffect, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TextInput,
  Pressable,
  RefreshControl,
  Platform,
  ScrollView,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";
import type { TranslationKey } from "@/lib/i18n";
import { api } from "@/lib/api";
import { Enter } from "@/components/Enter";
import { Skeleton } from "@/components/Skeleton";
import { AnimatedPressable } from "@/components/AnimatedPressable";

const FILTERS: { key: string; labelKey: TranslationKey }[] = [
  { key: "all", labelKey: "filter.all" },
  { key: "today", labelKey: "filter.today" },
  { key: "soon", labelKey: "filter.soon" },
  { key: "past", labelKey: "filter.past" },
];

const CATEGORY_ICONS: Record<string, string> = {
  cleanup: "trash-outline",
  planting: "leaf-outline",
  recycling: "refresh-outline",
  education: "book-outline",
  wildlife: "paw-outline",
  water: "water-outline",
  default: "earth-outline",
};

const CATEGORY_LABELS: Record<string, TranslationKey> = {
  cleanup: "category.cleanup",
  planting: "category.planting",
  recycling: "category.recycling",
  education: "category.education",
  wildlife: "category.wildlife",
  water: "category.water",
  default: "category.default",
};

function EventCard({ event }: { event: any }) {
  const { theme, t, locale } = usePreferences();
  const { isTablet, isDesktop } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const date = new Date(event.startAt);
  const isPast = new Date(event.endAt).getTime() < Date.now();
  const formattedDate = date.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  });
  const formattedTime = date.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
  const iconName = CATEGORY_ICONS[event.category] || CATEGORY_ICONS.default;
  const categoryLabelKey = CATEGORY_LABELS[event.category] || CATEGORY_LABELS.default;

  return (
    <AnimatedPressable
      style={[styles.card, (isTablet || isDesktop) && styles.cardGrid, isPast && styles.cardPast]}
      pressedScale={0.98}
      onPress={() => router.push(`/event/${event.id}`)}
    >
      <View style={styles.cardIconContainer}>
        <Ionicons name={iconName as any} size={24} color={theme.tint} />
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardTitle} numberOfLines={1} ellipsizeMode="tail">
          {event.title}
        </Text>
        <View style={styles.cardMeta}>
          <Ionicons name="calendar-outline" size={14} color={theme.textSecondary} />
          <Text style={styles.cardMetaText}>
            {formattedDate}, {formattedTime}
          </Text>
        </View>
        {event.address && (
          <View style={styles.cardMeta}>
            <Ionicons name="location-outline" size={14} color={theme.textSecondary} />
            <Text style={styles.cardMetaText} numberOfLines={1} ellipsizeMode="tail">
              {event.address}
            </Text>
          </View>
        )}
        <View style={styles.cardBadge}>
          <Text style={styles.cardBadgeText}>{t(categoryLabelKey)}</Text>
        </View>
        {isPast && (
          <View style={styles.cardPastBadge}>
            <Text style={styles.cardPastText}>{t("event.pastBadge")}</Text>
          </View>
        )}
      </View>
      <View style={styles.cardChevron}>
        <Ionicons name="chevron-forward" size={20} color={theme.tabIconDefault} />
      </View>
    </AnimatedPressable>
  );
}

export default function EventsScreen() {
  const { theme, t } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { isTablet, isDesktop, isWide, isUltrawide } = useLayoutMode();
  const numColumns = isUltrawide ? 4 : isWide ? 3 : isTablet || isDesktop ? 2 : 1;
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const {
    data: events,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["events", debouncedSearch, activeFilter],
    queryFn: () =>
      api.getEvents({
        search: debouncedSearch || undefined,
        filter: activeFilter === "all" ? undefined : activeFilter,
      }),
  });

  const topInset = Platform.OS === "web" ? 0 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t("events.title")}</Text>
        <Text style={styles.headerSubtitle}>{t("events.subtitle")}</Text>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={theme.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder={t("events.searchPlaceholder")}
          placeholderTextColor={theme.textSecondary}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color={theme.textSecondary} />
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtersScroll}
        contentContainerStyle={styles.filtersRow}
      >
        {FILTERS.map((f) => (
          <AnimatedPressable
            key={f.key}
            pressedScale={0.92}
            style={[
              styles.filterChip,
              activeFilter === f.key && styles.filterChipActive,
            ]}
            onPress={() => setActiveFilter(f.key)}
          >
            <Text
              style={[
                styles.filterChipText,
                activeFilter === f.key && styles.filterChipTextActive,
              ]}
            >
              {t(f.labelKey)}
            </Text>
          </AnimatedPressable>
        ))}
      </ScrollView>

      {isLoading ? (
        <View style={[styles.listContent, numColumns > 1 && styles.loadingGrid]}>
          {[0, 1, 2, 3, 4, 5].slice(0, numColumns > 1 ? 6 : 4).map((i) => (
            <Skeleton
              key={i}
              height={94}
              width={numColumns === 4 ? "23%" : numColumns === 3 ? "32%" : numColumns === 2 ? "49%" : "100%"}
              style={{ marginTop: 10 }}
            />
          ))}
        </View>
      ) : isError ? (
        <View style={styles.emptyState}>
          <Ionicons name="alert-circle-outline" size={48} color={theme.danger} />
          <Text style={styles.emptyTitle}>{t("events.loadErrorTitle")}</Text>
          <Text style={styles.emptySubtitle}>
            {error instanceof Error ? error.message : t("events.loadErrorFallback")}
          </Text>
          <Pressable style={styles.retryButton} onPress={() => refetch()}>
            <Text style={styles.retryText}>{t("common.retry")}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          key={`events-${numColumns}`}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? styles.listRow : undefined}
          data={events || []}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <Enter
              delay={Math.min(index, 6) * 55}
              style={numColumns === 4 ? styles.gridItem4 : numColumns === 3 ? styles.gridItem3 : numColumns === 2 ? styles.gridItem2 : undefined}
            >
              <EventCard event={item} />
            </Enter>
          )}
          contentContainerStyle={[styles.listContent, isDesktop && styles.listContentDesktop]}
          scrollEnabled={!!(events && events.length > 0)}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={theme.tint}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="leaf-outline" size={48} color={theme.tabIconDefault} />
              <Text style={styles.emptyTitle}>{t("events.emptyTitle")}</Text>
              <Text style={styles.emptySubtitle}>{t("events.emptySubtitle")}</Text>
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
  headerSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    marginHorizontal: 20,
    marginTop: 12,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: theme.border,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: theme.text,
  },
  filtersScroll: {
    flexGrow: 0,
    flexShrink: 0,
    marginTop: 12,
    marginBottom: 8,
  },
  filtersRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    gap: 8,
  },
  filterChip: {
    flexShrink: 0,
    alignSelf: "flex-start",
    height: 36,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
  },
  filterChipActive: {
    backgroundColor: theme.tint,
    borderColor: theme.tint,
  },
  filterChipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
  },
  filterChipTextActive: {
    color: "#fff",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  listContentDesktop: {
    paddingBottom: 40,
  },
  listRow: {
    gap: 12,
  },
  gridItem2: {
    flexGrow: 1,
    flexBasis: "48.5%",
    minWidth: 0,
  },
  gridItem3: {
    flexGrow: 1,
    flexBasis: "32%",
    minWidth: 0,
  },
  gridItem4: {
    flexGrow: 1,
    flexBasis: "23.5%",
    minWidth: 0,
  },
  loadingGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  cardGrid: {
    flex: 1,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: theme.border,
  },
  cardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.tintLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cardContent: {
    flex: 1,
    minWidth: 0,
  },
  cardChevron: {
    flexShrink: 0,
    marginLeft: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
    marginBottom: 4,
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  cardMetaText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
  },
  cardBadge: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: theme.tintLight,
  },
  cardBadgeText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: theme.scheme === "dark" ? theme.tabIconSelected : theme.tint,
  },
  cardPast: {
    opacity: 0.75,
  },
  cardPastBadge: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: theme.surfaceSecondary,
  },
  cardPastText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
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
    textAlign: "center",
    paddingHorizontal: 16,
  },
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: theme.tint,
  },
  retryText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
