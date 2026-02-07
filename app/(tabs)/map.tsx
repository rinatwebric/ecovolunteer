import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ActivityIndicator,
  Platform,
  ScrollView,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";

let MapView: any = null;
let Marker: any = null;
try {
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
} catch {}

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const [selectedEvent, setSelectedEvent] = useState<any>(null);

  const { data: events, isLoading } = useQuery({
    queryKey: ["events-map"],
    queryFn: () => api.getEvents(),
  });

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  if (Platform.OS === "web" || !MapView) {
    return (
      <View style={[styles.container, { paddingTop: topInset }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Event Map</Text>
        </View>
        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={Colors.light.tint} />
          </View>
        ) : (
          <ScrollView
            style={styles.webList}
            contentContainerStyle={styles.webListContent}
          >
            <View style={styles.webMapNotice}>
              <Ionicons name="map-outline" size={32} color={Colors.light.tint} />
              <Text style={styles.webMapNoticeText}>
                Map view available on mobile devices
              </Text>
            </View>
            {(events || []).map((event: any) => (
              <Pressable
                key={event.id}
                style={({ pressed }) => [
                  styles.eventItem,
                  pressed && { opacity: 0.7 },
                ]}
                onPress={() => router.push(`/event/${event.id}`)}
              >
                <Ionicons name="location" size={20} color={Colors.light.tint} />
                <View style={styles.eventItemContent}>
                  <Text style={styles.eventItemTitle}>{event.title}</Text>
                  <Text style={styles.eventItemAddress}>
                    {event.address || `${event.lat.toFixed(4)}, ${event.lng.toFixed(4)}`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.light.tabIconDefault} />
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={{
          latitude: 55.7558,
          longitude: 37.6173,
          latitudeDelta: 0.5,
          longitudeDelta: 0.5,
        }}
        showsUserLocation
      >
        {(events || []).map((event: any) => (
          <Marker
            key={event.id}
            coordinate={{ latitude: event.lat, longitude: event.lng }}
            title={event.title}
            description={event.address || ""}
            onPress={() => setSelectedEvent(event)}
          />
        ))}
      </MapView>

      {selectedEvent && (
        <View style={[styles.selectedCard, { bottom: insets.bottom + 90 }]}>
          <Pressable
            style={styles.selectedCardClose}
            onPress={() => setSelectedEvent(null)}
          >
            <Ionicons name="close" size={20} color={Colors.light.textSecondary} />
          </Pressable>
          <Text style={styles.selectedCardTitle}>{selectedEvent.title}</Text>
          <Text style={styles.selectedCardAddress}>
            {selectedEvent.address || ""}
          </Text>
          <Pressable
            style={styles.selectedCardButton}
            onPress={() => {
              router.push(`/event/${selectedEvent.id}`);
              setSelectedEvent(null);
            }}
          >
            <Text style={styles.selectedCardButtonText}>View Details</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  webList: {
    flex: 1,
  },
  webListContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  webMapNotice: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    gap: 8,
  },
  webMapNoticeText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  eventItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  eventItemContent: {
    flex: 1,
    marginLeft: 10,
  },
  eventItemTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  eventItemAddress: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  selectedCard: {
    position: "absolute",
    left: 20,
    right: 20,
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  selectedCardClose: {
    position: "absolute",
    top: 12,
    right: 12,
  },
  selectedCardTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginBottom: 4,
  },
  selectedCardAddress: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 12,
  },
  selectedCardButton: {
    backgroundColor: Colors.light.tint,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  selectedCardButtonText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
});
