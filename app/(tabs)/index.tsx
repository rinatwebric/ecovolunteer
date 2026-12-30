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
import { useIsFocused } from "@react-navigation/native";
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
import { EventArtwork, EventCategory } from "@/components/EventArtwork";
import { isDemoMode } from "@/lib/data-mode";

const FILTERS: { key: string; labelKey: TranslationKey }[] = [
  { key: "all", labelKey: "filter.all" },
  { key: "today", labelKey: "filter.today" },
  { key: "soon", labelKey: "filter.soon" },
  { key: "past", labelKey: "filter.past" },
];

type EventItem = Awaited<ReturnType<typeof api.getEvents>>[number];

function EventCard({ event, now }: { event: EventItem; now: number }) {
  const { theme, t, locale } = usePreferences();
  const { isTablet } = useLayoutMode();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const start = new Date(event.startAt);
  const end = new Date(event.endAt);
  const isPast = end.getTime() < now;
  const live = !isPast && start.getTime() <= now;
  const day = (date: Date) => date.toLocaleDateString(locale, { month: "short", day: "numeric" });
  const time = (date: Date) => date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const endDay = start.toDateString() === end.toDateString() ? "" : day(end) + ", ";

  return (
    <AnimatedPressable
      accessibilityRole="button"
      style={[
        styles.card,
        isTablet && styles.cardGrid,
        (hovered || focused) && { borderColor: theme.tabIconSelected },
      ]}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      pressedScale={0.985}
      onPress={() => router.push(`/event/${event.id}`)}
    >
      <EventArtwork event={event} />
      <View style={[styles.cardContent, isTablet && styles.cardContentGrid]}>
        <View style={styles.cardHeader}>
          <EventCategory category={event.category} />
          {isPast || live ? (
            <View style={styles.meta}>
              <Ionicons name="time-outline" size={15} color={theme.textSecondary} />
              <Text style={styles.metaText}>{t(isPast ? "event.pastBadge" : "events.live")}</Text>
            </View>
          ) : (
            <Ionicons name="arrow-forward" size={18} color={hovered ? theme.tabIconSelected : theme.textSecondary} />
          )}
        </View>
        <Text style={[styles.cardTitle, isTablet && styles.cardTitleGrid]} numberOfLines={2}>
          {event.title}
        </Text>
        <View style={styles.meta}>
          <Ionicons name="calendar-outline" size={16} color={theme.textSecondary} />
          <Text style={styles.metaText}>{day(start)}, {time(start)} – {endDay}{time(end)}</Text>
        </View>
        {!!event.address && (
          <View style={styles.meta}>
            <Ionicons name="location-outline" size={16} color={theme.textSecondary} />
            <Text style={styles.metaText} numberOfLines={2}>{event.address}</Text>
          </View>
        )}
      </View>
    </AnimatedPressable>
  );
}

export default function EventsScreen() {
  const { theme, t, language } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { isTablet, isDesktop, isWide, isUltrawide } = useLayoutMode();
  const numColumns = isUltrawide ? 4 : isWide ? 3 : isTablet || isDesktop ? 2 : 1;
  // Equal widths even on short rows. 4 × 23.5% + 3 × 2% = 100%.
  const columnWidth = (["100%", "49%", "32%", "23.5%"] as const)[numColumns - 1];
  const isFocused = useIsFocused();
  const [now, setNow] = useState(() => Date.now());
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");

  const clearSearch = () => {
    setSearch("");
    setDebouncedSearch("");
  };

  useEffect(() => {
    if (!search.trim()) return;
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
    queryKey: ["events", debouncedSearch, activeFilter, language],
    queryFn: () =>
      api.getEvents({
        search: debouncedSearch || undefined,
        filter: activeFilter === "all" ? undefined : activeFilter,
      }),
  });

  // Refresh when the next event starts or ends, or a date filter rolls over.
  useEffect(() => {
    if (!events || !isFocused) return;
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    // The past-only result cannot tell us which upcoming event ends next.
    let next = midnight.getTime();
    if (activeFilter === "past") next = Math.min(next, Date.now() + 60_000);
    for (const event of events) {
      const start = Date.parse(event.startAt);
      const end = Date.parse(event.endAt) + 1;
      if (start > now) next = Math.min(next, start);
      if (end > now) next = Math.min(next, end);
    }
    const timer = setTimeout(() => {
      setNow(Date.now());
      void refetch();
    }, Math.max(0, next - Date.now()));
    return () => clearTimeout(timer);
  }, [activeFilter, events, isFocused, now, refetch]);

  const topInset = Platform.OS === "web" ? 0 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={[styles.toolbar, isDesktop && styles.toolbarDesktop]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.headerTitle}>{t("events.title")}</Text>
          {isDemoMode && (
            <View style={styles.meta}>
              <Ionicons name="location-outline" size={16} color={theme.textSecondary} />
              <Text style={styles.metaText}>{t("events.austin")}</Text>
            </View>
          )}
        </View>
        <View style={[styles.searchContainer, isDesktop && styles.searchDesktop]}>
          <Ionicons name="search" size={18} color={theme.textSecondary} />
          <TextInput
            style={styles.searchInput}
            accessibilityLabel={t("events.searchPlaceholder")}
            placeholder={t("events.searchPlaceholder")}
            placeholderTextColor={theme.textSecondary}
            value={search}
            onChangeText={(value) => {
              setSearch(value);
              if (!value.trim()) setDebouncedSearch("");
            }}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("events.clear")}
              hitSlop={10}
              onPress={clearSearch}
            >
              <Ionicons name="close-circle" size={20} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtersScroll}
        contentContainerStyle={styles.filtersRow}
      >
        {FILTERS.map((f) => (
          <AnimatedPressable
            key={f.key}
            accessibilityRole="button"
            accessibilityState={{ selected: activeFilter === f.key }}
            hitSlop={{ top: 4, bottom: 4 }}
            pressedScale={0.96}
            style={[
              styles.filterChip,
              !isTablet && language === "ru" && styles.compactFilter,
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
          {Array.from({ length: numColumns * 2 }, (_, i) => (
            <Skeleton
              key={i}
              height={isTablet ? 314 : 265}
              width={columnWidth}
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
              delay={Math.min(index, 5) * 35}
              style={{ width: columnWidth }}
            >
              <EventCard event={item} now={now} />
            </Enter>
          )}
          contentContainerStyle={[styles.listContent, isDesktop && styles.listContentDesktop]}
          keyboardShouldPersistTaps="handled"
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
              {!!(search || debouncedSearch || activeFilter !== "all") && (
                <AnimatedPressable
                  accessibilityRole="button"
                  style={styles.retryButton}
                  onPress={() => {
                    clearSearch();
                    setActiveFilter("all");
                  }}
                >
                  <Text style={styles.retryText}>{t("events.reset")}</Text>
                </AnimatedPressable>
              )}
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
  toolbar: {
    paddingHorizontal: 20,
    paddingTop: 14,
    gap: 14,
  },
  toolbarDesktop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 22,
    paddingBottom: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 14,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.6,
    color: theme.text,
  },
  searchDesktop: { width: "42%", maxWidth: 480 },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.border,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 8,
    paddingVertical: 8,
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
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
  },
  compactFilter: { paddingHorizontal: 8 },
  filterChipActive: {
    backgroundColor: theme.primaryButton,
    borderColor: theme.primaryButton,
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
  listRow: { columnGap: "2%" },
  loadingGrid: { flexDirection: "row", flexWrap: "wrap", columnGap: "2%" },
  cardGrid: { flex: 1 },
  card: {
    overflow: "hidden",
    backgroundColor: theme.surface,
    borderRadius: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: theme.border,
  },
  cardContent: { padding: 16, gap: 6 },
  cardContentGrid: { padding: 18 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  cardTitle: {
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.3,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
    marginBottom: 4,
  },
  cardTitleGrid: { minHeight: 46 },
  meta: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  metaText: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 18,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 40,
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
    backgroundColor: theme.primaryButton,
  },
  retryText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
