import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { isDemoMode } from "@/lib/data-mode";
import type { TranslationKey } from "@/lib/i18n";
import { usePreferences } from "@/lib/preferences";
import zilker from "@/assets/events/event-1.jpg";
import boardwalk from "@/assets/events/event-2.jpg";
import creek from "@/assets/events/event-3.jpg";
import hydePark from "@/assets/events/event-4.jpg";
import mueller from "@/assets/events/event-5.jpg";
import pease from "@/assets/events/event-6.jpg";
import market from "@/assets/events/event-7.jpg";

const covers: Record<string, number> = {
  "event-1": zilker,
  "event-2": boardwalk,
  "event-3": creek,
  "event-4": hydePark,
  "event-5": mueller,
  "event-6": pease,
  "event-7": market,
};

const CATEGORY_ICONS: Record<string, React.ComponentProps<typeof Ionicons>["name"]> = {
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

export function EventCategory({ category }: { category: string }) {
  const { theme, t } = usePreferences();
  const icon = CATEGORY_ICONS[category] ?? CATEGORY_ICONS.default;
  const label = CATEGORY_LABELS[category] ?? CATEGORY_LABELS.default;
  return (
    <View style={styles.category}>
      <Ionicons name={icon} size={16} color={theme.tabIconSelected} />
      <Text style={[styles.label, { color: theme.tabIconSelected }]}>{t(label)}</Text>
    </View>
  );
}

export function EventArtwork({ event, detail = false }: {
  event: { id: string; imageUrl?: string | null };
  detail?: boolean;
}) {
  const source = event.imageUrl ? { uri: event.imageUrl } : isDemoMode ? covers[event.id] : null;
  if (!source) return null;
  return (
    <View style={[styles.image, detail && styles.detail]}>
      <Image accessible={false} source={source} resizeMode="cover" style={styles.fill} />
    </View>
  );
}

const styles = StyleSheet.create({
  category: { flexDirection: "row", alignItems: "center", gap: 6 },
  label: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  fill: { width: "100%", height: "100%" },
  image: { width: "100%", aspectRatio: 8 / 3, maxHeight: 210, overflow: "hidden" },
  detail: { borderRadius: 16, maxHeight: 260, marginBottom: 16 },
});
