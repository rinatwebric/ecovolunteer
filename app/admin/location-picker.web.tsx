import "leaflet/dist/leaflet.css";
import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View, TextInput, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import * as L from "leaflet";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { setPendingLocation } from "@/lib/location-store";

const DEFAULT_CENTER: [number, number] = [42.8746, 74.5698]; // Bishkek center as default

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

// Custom orange marker icon for active selection
const customSelectedIcon = typeof window !== "undefined" ? L.divIcon({
  html: `
    <svg width="30" height="38" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M15 0C6.72 0 0 6.72 0 15C0 24 15 38 15 38C15 38 30 24 30 15C30 6.72 23.28 0 15 0Z" fill="#FF8C42"/>
      <circle cx="15" cy="14" r="6" fill="white"/>
      <circle cx="15" cy="14" r="3" fill="#FF8C42"/>
    </svg>
  `,
  className: 'custom-leaflet-marker',
  iconSize: [30, 38],
  iconAnchor: [15, 38],
  popupAnchor: [0, -34]
}) : undefined;

function MapEvents({ onClick }: { onClick: (latlng: L.LatLng) => void }) {
  useMapEvents({
    click(e) {
      onClick(e.latlng);
    },
  });
  return null;
}

export default function LocationPickerWeb() {
  const { theme, t } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  configureLeafletIcons();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  
  const initial = useMemo(() => {
    // Number("") is 0, which would silently place the map in the ocean.
    const latVal = params.lat ? Number(params.lat) : NaN;
    const lngVal = params.lng ? Number(params.lng) : NaN;
    return {
      lat: Number.isFinite(latVal) ? latVal : DEFAULT_CENTER[0],
      lng: Number.isFinite(lngVal) ? lngVal : DEFAULT_CENTER[1],
    };
  }, [params.lat, params.lng]);

  const [lat, setLat] = useState(initial.lat.toString());
  const [lng, setLng] = useState(initial.lng.toString());

  const mapCenter: [number, number] = useMemo(() => {
    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    if (Number.isFinite(latNum) && Number.isFinite(lngNum)) {
      return [latNum, lngNum];
    }
    return DEFAULT_CENTER;
  }, [initial]);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/admin/event-form");
    }
  };

  const handleConfirm = () => {
    const latValue = parseFloat(lat);
    const lngValue = parseFloat(lng);
    if (!Number.isFinite(latValue) || !Number.isFinite(lngValue)) return;
    setPendingLocation({ lat: latValue, lng: lngValue });
    handleGoBack();
  };

  const mapStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    minHeight: "320px",
  };

  return (
    <View style={[styles.container, { paddingTop: 0 }]}>
      <style>{`
        .custom-leaflet-marker {
          background: none !important;
          border: none !important;
          filter: drop-shadow(0px 3px 5px rgba(0,0,0,0.3));
        }
      `}</style>

      <View style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>{t("picker.title")}</Text>
        <Pressable style={styles.confirmButton} onPress={handleConfirm}>
          <Text style={styles.confirmText}>{t("common.done")}</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        <View style={styles.mapContainerWrap}>
          <MapContainer
            center={mapCenter}
            zoom={13}
            scrollWheelZoom
            style={mapStyle}
          >
            <TileLayer
              attribution={theme.scheme === "dark" ? "&copy; OpenStreetMap contributors &copy; CARTO" : "&copy; OpenStreetMap contributors"}
              url={theme.scheme === "dark" ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" : "https://tile.openstreetmap.org/{z}/{x}/{y}.png"}
            />
            <MapEvents onClick={(latlng) => {
              setLat(latlng.lat.toFixed(6));
              setLng(latlng.lng.toFixed(6));
            }} />
            {Number.isFinite(parseFloat(lat)) && Number.isFinite(parseFloat(lng)) && (
              <Marker position={[parseFloat(lat), parseFloat(lng)]} icon={customSelectedIcon} />
            )}
          </MapContainer>
        </View>

        <View style={styles.card}>
          <Text style={styles.instructions}>{t("picker.instructions")}</Text>
          <View style={styles.rowFields}>
            <View style={styles.field}>
              <Text style={styles.label}>{t("picker.latitude")}</Text>
              <TextInput
                style={styles.input}
                value={lat}
                onChangeText={setLat}
                placeholder="42.8746"
                keyboardType="numeric"
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>{t("picker.longitude")}</Text>
              <TextInput
                style={styles.input}
                value={lng}
                onChangeText={setLng}
                placeholder="74.5698"
                keyboardType="numeric"
              />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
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
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: theme.text,
    textAlign: "center",
  },
  confirmButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: theme.tint,
  },
  confirmText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  content: {
    flex: 1,
    padding: 16,
    gap: 16,
  },
  mapContainerWrap: {
    flex: 1,
    minHeight: 320,
    overflow: "hidden",
    borderRadius: 12,
  },
  card: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.border,
  },
  instructions: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
    marginBottom: 12,
  },
  rowFields: {
    flexDirection: "row",
    gap: 12,
  },
  field: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: theme.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: theme.text,
  },
});
