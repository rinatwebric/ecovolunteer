import "leaflet/dist/leaflet.css";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import * as L from "leaflet";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { api } from "@/lib/api";

type EventPoint = {
  id: string | number;
  title: string;
  address?: string | null;
  lat: number;
  lng: number;
};

const DEFAULT_CENTER: [number, number] = [55.7558, 37.6173];

let leafletIconsConfigured = false;
function configureLeafletIcons() {
  if (leafletIconsConfigured) return;
  leafletIconsConfigured = true;

  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  });
}

const customEventIcon = typeof window !== "undefined" ? L.divIcon({
  html: `
    <svg width="30" height="38" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M15 0C6.72 0 0 6.72 0 15C0 24 15 38 15 38C15 38 30 24 30 15C30 6.72 23.28 0 15 0Z" fill="#2D9F6F"/>
      <circle cx="15" cy="14" r="6" fill="white"/>
      <circle cx="15" cy="14" r="3" fill="#2D9F6F"/>
    </svg>
  `,
  className: 'custom-leaflet-marker',
  iconSize: [30, 38],
  iconAnchor: [15, 38],
  popupAnchor: [0, -34]
}) : undefined;

function FitBounds({ points, enabled }: { points: [number, number][]; enabled: boolean }) {
  const map = useMap();

  useEffect(() => {
    if (!enabled || points.length === 0) return;

    if (points.length === 1) {
      map.setView(points[0], 13, { animate: true });
      return;
    }

    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [32, 32] });
  }, [map, points, enabled]);

  return null;
}

function CenterOnLocation({ location }: { location: [number, number] | null }) {
  const map = useMap();

  useEffect(() => {
    if (!location) return;
    map.setView(location, 13, { animate: true });
  }, [location, map]);

  return null;
}

export default function MapScreen() {
  const { theme, t } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  configureLeafletIcons();

  const [selectedEvent, setSelectedEvent] = useState<EventPoint | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const { data: events, isLoading } = useQuery({
    queryKey: ["events-map"],
    queryFn: () => api.getEvents(),
  });

  const points = useMemo(() => {
    return (events || [])
      .filter((event: EventPoint) => Number.isFinite(event.lat) && Number.isFinite(event.lng))
      .map((event: EventPoint) => [event.lat, event.lng] as [number, number]);
  }, [events]);

  const mapStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    minHeight: 320,
  };

  const requestUserLocation = () => {
    if (!navigator?.geolocation) {
      setLocError("no_geolocation");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation([pos.coords.latitude, pos.coords.longitude]);
        setLocError(null);
        setIsLocating(false);
      },
      () => {
        setLocError("location_failed");
        setIsLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 10000,
      }
    );
  };

  return (
    <View style={styles.container}>
      <style>{`
        .custom-leaflet-marker {
          background: none !important;
          border: none !important;
          filter: drop-shadow(0px 3px 5px rgba(0,0,0,0.3));
        }
      `}</style>
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Ionicons name="leaf" size={20} color={theme.tint} />
          </View>
          <Text style={styles.logoText}>{t("app.name")}</Text>
        </View>
        <Text style={styles.headerTitle}>{t("map.title")}</Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.tint} />
        </View>
      ) : (
        <View style={styles.mapWrap}>
          <MapContainer
            style={mapStyle}
            center={DEFAULT_CENTER}
            zoom={11}
            scrollWheelZoom
          >
            <TileLayer
              attribution={theme.scheme === "dark" ? "&copy; OpenStreetMap contributors &copy; CARTO" : "&copy; OpenStreetMap contributors"}
              url={theme.scheme === "dark" ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" : "https://tile.openstreetmap.org/{z}/{x}/{y}.png"}
            />
            <FitBounds points={points} enabled={!userLocation} />
            <CenterOnLocation location={userLocation} />

            {userLocation && (
              <CircleMarker
                center={userLocation}
                radius={7}
                pathOptions={{ color: "#2563eb", fillColor: "#2563eb", fillOpacity: 1 }}
              />
            )}

            {(events || []).map((event: EventPoint) => (
              <Marker key={event.id} position={[event.lat, event.lng]} icon={customEventIcon}>
                <Popup>
                  <div style={{ minWidth: 180 }}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>{event.title}</div>
                    <div style={{ fontSize: 12, color: "#4b5563", marginBottom: 8 }}>
                      {event.address || `${event.lat.toFixed(4)}, ${event.lng.toFixed(4)}`}
                    </div>
                    <Pressable
                      onPress={() => router.push(`/event/${event.id}`)}
                      style={{
                        backgroundColor: theme.tint,
                        padding: 8,
                        borderRadius: 8,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ color: "#fff", fontSize: 12, fontFamily: "Inter_600SemiBold" }}>{t("common.details")}</Text>
                    </Pressable>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </View>
      )}

      <Pressable style={styles.locationButton} onPress={requestUserLocation} disabled={isLocating}>
        {isLocating ? (
          <ActivityIndicator size="small" color={theme.text} />
        ) : (
          <Ionicons name="locate" size={18} color={theme.text} />
        )}
      </Pressable>

      {locError && (
        <View style={styles.locationNotice}>
          <Ionicons name="alert-circle-outline" size={16} color={theme.textSecondary} />
          <Text style={styles.locationNoticeText}>
            {locError === "no_geolocation"
              ? t("map.browserNoGeolocation")
              : t("map.locationFailed")}
          </Text>
        </View>
      )}

      {selectedEvent && (
        <View style={styles.selectedCard}>
          <Pressable style={styles.selectedCardClose} onPress={() => setSelectedEvent(null)}>
            <Ionicons name="close" size={20} color={theme.textSecondary} />
          </Pressable>
          <Text style={styles.selectedCardTitle}>{selectedEvent.title}</Text>
          <Text style={styles.selectedCardAddress}>
            {selectedEvent.address || `${selectedEvent.lat.toFixed(4)}, ${selectedEvent.lng.toFixed(4)}`}
          </Text>
          <Pressable
            style={styles.selectedCardButton}
            onPress={() => {
              router.push(`/event/${selectedEvent.id}`);
              setSelectedEvent(null);
            }}
          >
            <Text style={styles.selectedCardButtonText}>{t("common.details")}</Text>
          </Pressable>
        </View>
      )}

      {!isLoading && (!events || events.length === 0) && (
        <View style={styles.emptyState}>
          <Ionicons name="map-outline" size={28} color={theme.textSecondary} />
          <Text style={styles.emptyText}>{t("map.emptyNoCoordinates")}</Text>
        </View>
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
    paddingTop: 16,
    paddingBottom: 12,
    alignItems: "center",
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 8,
  },
  logoCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: theme.tint,
    marginTop: 6,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: theme.text,
    textAlign: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  mapWrap: {
    flex: 1,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.border,
  },
  emptyState: {
    position: "absolute",
    right: 20,
    bottom: 20,
    backgroundColor: theme.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: theme.border,
  },
  emptyText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
  },
  selectedCard: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 24,
    backgroundColor: theme.surface,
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
    color: theme.text,
    marginBottom: 4,
  },
  selectedCardAddress: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: theme.textSecondary,
    marginBottom: 12,
  },
  selectedCardButton: {
    backgroundColor: theme.tint,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  selectedCardButtonText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  locationButton: {
    position: "absolute",
    right: 24,
    bottom: 104,
    backgroundColor: theme.surface,
    borderRadius: 999,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
  },
  locationNotice: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 164,
    backgroundColor: theme.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: theme.border,
  },
  locationNoticeText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
  },
});
