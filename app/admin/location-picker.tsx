import React, { useMemo, useRef, useState, useEffect } from "react";
import { StyleSheet, Text, View, Pressable, ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { WebView } from "react-native-webview";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { setPendingLocation } from "@/lib/location-store";

const DEFAULT_COORDS = { latitude: 30.2672, longitude: -97.7431 };

export default function LocationPickerScreen() {
  const { theme, t } = usePreferences();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const webViewRef = useRef<any>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const initialCoords = useMemo(() => {
    // Number("") is 0, which would silently place the map in the ocean.
    const lat = params.lat ? Number(params.lat) : NaN;
    const lng = params.lng ? Number(params.lng) : NaN;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { latitude: lat, longitude: lng };
    }
    return DEFAULT_COORDS;
  }, [params.lat, params.lng]);

  const [selected, setSelected] = useState(initialCoords);

  useEffect(() => {
    if (mapReady && webViewRef.current) {
      webViewRef.current.postMessage(
        JSON.stringify({ type: "setSelected", payload: selected })
      );
    }
  }, [mapReady, selected]);

  const handleConfirm = () => {
    setPendingLocation({ lat: selected.latitude, lng: selected.longitude });
    router.back();
  };

  const handleLocate = async () => {
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setIsLocating(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setSelected(coords);
      if (mapReady && webViewRef.current) {
        webViewRef.current.postMessage(
          JSON.stringify({ type: "setSelected", payload: coords })
        );
      }
    } catch {
      // ignore
    }
    setIsLocating(false);
  };

  const html = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
          <style>
            html, body, #map { height: 100%; margin: 0; padding: 0; }
            .leaflet-container { background: #eef2f5; }
            .custom-leaflet-marker {
              background: none !important;
              border: none !important;
              filter: drop-shadow(0px 3px 5px rgba(0,0,0,0.3));
            }
          </style>
        </head>
        <body>
          <div id="map"></div>
          <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
          <script>
            // Custom SVG pin for selected location (accent color orange)
            const selectedIcon = L.divIcon({
              html: \`
                <svg width="30" height="38" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M15 0C6.72 0 0 6.72 0 15C0 24 15 38 15 38C15 38 30 24 30 15C30 6.72 23.28 0 15 0Z" fill="#FF8C42"/>
                  <circle cx="15" cy="14" r="6" fill="white"/>
                  <circle cx="15" cy="14" r="3" fill="#FF8C42"/>
                </svg>
              \`,
              className: 'custom-leaflet-marker',
              iconSize: [30, 38],
              iconAnchor: [15, 38],
              popupAnchor: [0, -34]
            });

            const map = L.map('map').setView([${initialCoords.latitude}, ${initialCoords.longitude}], 12);
            L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 19,
              attribution: '&copy; OpenStreetMap contributors'
            }).addTo(map);

            let marker = null;
            const setSelected = (coords) => {
              if (!coords) return;
              if (!marker) {
                marker = L.marker([coords.latitude, coords.longitude], { icon: selectedIcon }).addTo(map);
              } else {
                marker.setLatLng([coords.latitude, coords.longitude]);
              }
              map.setView([coords.latitude, coords.longitude], 13, { animate: true });
            };

            map.on('click', (e) => {
              const coords = { latitude: e.latlng.lat, longitude: e.latlng.lng };
              setSelected(coords);
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'selected', payload: coords }));
            });

            const handleMessage = (event) => {
              try {
                const raw = typeof event.data === 'string' ? event.data : event?.data;
                const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
                if (data?.type === 'setSelected') setSelected(data.payload);
              } catch {}
            };

            window.addEventListener('message', handleMessage);
            document.addEventListener('message', handleMessage);

            window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
          </script>
        </body>
      </html>
    `;

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: insets.top }]}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>{t("picker.title")}</Text>
        <Pressable style={styles.confirmButton} onPress={handleConfirm}>
          <Text style={styles.confirmText}>{t("common.done")}</Text>
        </Pressable>
      </View>

      <WebView
        ref={webViewRef}
        originWhitelist={["*"]}
        source={{ html }}
        style={styles.map}
        onMessage={(event) => {
          try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.type === "selected") {
              setSelected({
                latitude: data.payload.latitude,
                longitude: data.payload.longitude,
              });
            }
            if (data.type === "ready") {
              setMapReady(true);
              webViewRef.current?.postMessage(
                JSON.stringify({ type: "setSelected", payload: selected })
              );
            }
          } catch {}
        }}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.coords}>
          <Ionicons name="location-outline" size={16} color={theme.textSecondary} />
          <Text style={styles.coordsText}>
            {selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)}
          </Text>
        </View>
        <Pressable
          style={[styles.locateButton, isLocating && styles.locateButtonDisabled]}
          onPress={handleLocate}
          disabled={isLocating}
        >
          {isLocating ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="locate-outline" size={16} color="#fff" />
              <Text style={styles.locateText}>{t("picker.myLocation")}</Text>
            </>
          )}
        </Pressable>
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
  map: {
    flex: 1,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  coords: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  coordsText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: theme.textSecondary,
  },
  locateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.tint,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locateButtonDisabled: {
    opacity: 0.7,
  },
  locateText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
