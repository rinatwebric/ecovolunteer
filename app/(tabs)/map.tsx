import React, { useMemo, useRef, useState, useEffect } from "react";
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
import * as Location from "expo-location";
import { WebView } from "react-native-webview";
import Colors from "@/constants/colors";
import { api } from "@/lib/api";

let MapView: any = null;
let Marker: any = null;
let UrlTile: any = null;
let PROVIDER_DEFAULT: any = undefined;
try {
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
  UrlTile = maps.UrlTile;
  PROVIDER_DEFAULT = maps.PROVIDER_DEFAULT;
} catch {}

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | number | null>(null);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationStatus, setLocationStatus] = useState<
    "idle" | "granted" | "denied" | "disabled" | "error"
  >("idle");
  const [isLocating, setIsLocating] = useState(false);
  const [hasCenteredOnUser, setHasCenteredOnUser] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const mapRef = useRef<any>(null);
  const locationWatch = useRef<Location.LocationSubscription | null>(null);
  const webViewRef = useRef<any>(null);

  const { data: events, isLoading } = useQuery({
    queryKey: ["events-map"],
    queryFn: () => api.getEvents(),
  });

  const topInset = Platform.OS === "web" ? 0 : insets.top;

  const eventPoints = useMemo(() => {
    return (events || [])
      .filter((event: any) => Number.isFinite(event.lat) && Number.isFinite(event.lng))
      .map((event: any) => ({
        latitude: event.lat,
        longitude: event.lng,
      }));
  }, [events]);

  const animateToCoords = (coords: { latitude: number; longitude: number }) => {
    if (!mapRef.current) return;
    mapRef.current.animateToRegion(
      {
        latitude: coords.latitude,
        longitude: coords.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      },
      500
    );
  };

  const startLocationWatch = async () => {
    locationWatch.current?.remove();
    locationWatch.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 2000,
        distanceInterval: 5,
        mayShowUserSettingsDialog: true,
      },
      (update) => {
        setUserLocation({
          latitude: update.coords.latitude,
          longitude: update.coords.longitude,
        });
        setLocationStatus("granted");
      }
    );
  };

  const requestHighAccuracyFix = async () => {
    if (Platform.OS === "web") return;
    try {
      setIsLocating(true);
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setLocationStatus("denied");
        return;
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setLocationStatus("disabled");
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
        mayShowUserSettingsDialog: true,
      });

      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setUserLocation(coords);
      setLocationStatus("granted");
      setHasCenteredOnUser(true);
      if (MapView && mapRef.current) {
        animateToCoords(coords);
      } else if (webViewRef.current) {
        webViewRef.current.postMessage(
          JSON.stringify({ type: "setUserLocation", payload: coords })
        );
      }
      if (!locationWatch.current) {
        await startLocationWatch();
      }
    } catch {
      setLocationStatus("error");
    } finally {
      setIsLocating(false);
    }
  };

  useEffect(() => {
    if (Platform.OS === "web") return;

    let canceled = false;
    const loadLocation = async () => {
      try {
        setLocationStatus("idle");
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== "granted") {
          if (!canceled) setLocationStatus("denied");
          return;
        }

        const servicesEnabled = await Location.hasServicesEnabledAsync();
        if (!servicesEnabled) {
          if (!canceled) setLocationStatus("disabled");
          return;
        }

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.BestForNavigation,
          mayShowUserSettingsDialog: true,
        });

        if (!canceled) {
          setUserLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
          setLocationStatus("granted");
        }

        if (!canceled) {
          await startLocationWatch();
        }
      } catch {
        if (!canceled) setLocationStatus("error");
      }
    };

    loadLocation();
    return () => {
      canceled = true;
      locationWatch.current?.remove();
      locationWatch.current = null;
    };
  }, []);

  const centerOnUser = () => {
    if (!userLocation || !mapRef.current) return;
    animateToCoords(userLocation);
  };

  useEffect(() => {
    if (!userLocation || !mapRef.current) return;
    if (!hasCenteredOnUser) {
      centerOnUser();
      setHasCenteredOnUser(true);
    }
  }, [hasCenteredOnUser, userLocation]);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    if (userLocation) {
      centerOnUser();
      return;
    }
    if (eventPoints.length > 0) {
      mapRef.current.fitToCoordinates(eventPoints, {
        edgePadding: { top: 80, right: 80, bottom: 80, left: 80 },
        animated: true,
      });
    }
  }, [eventPoints, mapReady, userLocation]);

  if (Platform.OS === "web") {
    return (
      <View style={[styles.container, { paddingTop: topInset }]}>
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <View style={styles.logoCircle}>
              <Ionicons name="leaf" size={20} color={Colors.light.tint} />
            </View>
            <Text style={styles.logoText}>Эковолонтер</Text>
          </View>
          <Text style={styles.headerTitle}>Карта событий</Text>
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
            // Custom SVG pin for events
            const eventIcon = L.divIcon({
              html: \`
                <svg width="30" height="38" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M15 0C6.72 0 0 6.72 0 15C0 24 15 38 15 38C15 38 30 24 30 15C30 6.72 23.28 0 15 0Z" fill="#2D9F6F"/>
                  <circle cx="15" cy="14" r="6" fill="white"/>
                  <circle cx="15" cy="14" r="3" fill="#2D9F6F"/>
                </svg>
              \`,
              className: 'custom-leaflet-marker',
              iconSize: [30, 38],
              iconAnchor: [15, 38],
              popupAnchor: [0, -34]
            });

            const map = L.map('map').setView([55.7558, 37.6173], 11);
            L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 19,
              attribution: '&copy; OpenStreetMap contributors'
            }).addTo(map);

            const eventMarkers = {};
            const setEvents = (events) => {
              Object.values(eventMarkers).forEach((marker) => marker.remove());
              Object.keys(eventMarkers).forEach((key) => delete eventMarkers[key]);
              events.forEach((event) => {
                const marker = L.marker([event.lat, event.lng], { icon: eventIcon }).addTo(map);
                marker.on('click', () => {
                  window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'select', id: event.id }));
                });
                eventMarkers[event.id] = marker;
              });
              if (events.length > 0) {
                const bounds = L.latLngBounds(events.map((e) => [e.lat, e.lng]));
                map.fitBounds(bounds, { padding: [32, 32] });
              }
            };

            let userMarker = null;
            const setUserLocation = (coords) => {
              if (!coords) return;
              if (!userMarker) {
                userMarker = L.circleMarker([coords.latitude, coords.longitude], {
                  radius: 7,
                  color: '#2563eb',
                  fillColor: '#2563eb',
                  fillOpacity: 1,
                }).addTo(map);
              } else {
                userMarker.setLatLng([coords.latitude, coords.longitude]);
              }
              map.setView([coords.latitude, coords.longitude], 13, { animate: true });
            };

            const handleMessage = (event) => {
              try {
                const raw = typeof event.data === 'string' ? event.data : event?.data;
                const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
                if (data?.type === 'setEvents') setEvents(data.payload || []);
                if (data?.type === 'setUserLocation') setUserLocation(data.payload);
              } catch {}
            };

            window.addEventListener('message', handleMessage);
            document.addEventListener('message', handleMessage);

            window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
          </script>
        </body>
      </html>
    `;

  useEffect(() => {
    if (!webViewRef.current) return;
    const payload = (events || [])
      .filter((event: any) => Number.isFinite(event.lat) && Number.isFinite(event.lng))
      .map((event: any) => ({
        id: event.id,
        lat: event.lat,
        lng: event.lng,
      }));
    webViewRef.current.postMessage(
      JSON.stringify({ type: "setEvents", payload })
    );
  }, [events]);

  useEffect(() => {
    if (!webViewRef.current || !userLocation) return;
    webViewRef.current.postMessage(
      JSON.stringify({ type: "setUserLocation", payload: userLocation })
    );
  }, [userLocation]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Ionicons name="leaf" size={20} color={Colors.light.tint} />
          </View>
          <Text style={styles.logoText}>Эковолонтер</Text>
        </View>
        <Text style={styles.headerTitle}>Карта событий</Text>
      </View>

      <View style={styles.webViewWrap}>
        <WebView
          ref={webViewRef}
          originWhitelist={["*"]}
          source={{ html }}
          style={styles.webView}
          onMessage={(event) => {
            try {
              const data = JSON.parse(event.nativeEvent.data);
              if (data.type === "select") {
                const eventMatch = (events || []).find((item: any) => item.id === data.id);
                setSelectedEvent(eventMatch ?? null);
                setSelectedEventId(data.id);
              }
              if (data.type === "ready") {
                const payload = (events || [])
                  .filter((event: any) => Number.isFinite(event.lat) && Number.isFinite(event.lng))
                  .map((event: any) => ({
                    id: event.id,
                    lat: event.lat,
                    lng: event.lng,
                  }));
                webViewRef.current?.postMessage(
                  JSON.stringify({ type: "setEvents", payload })
                );
                if (userLocation) {
                  webViewRef.current?.postMessage(
                    JSON.stringify({ type: "setUserLocation", payload: userLocation })
                  );
                }
              }
            } catch {}
          }}
        />
      </View>

      {locationStatus === "denied" && (
        <View style={[styles.locationNotice, { top: insets.top + 10 }]}>
          <Ionicons name="alert-circle-outline" size={16} color={Colors.light.textSecondary} />
          <Text style={styles.locationNoticeText}>
            Доступ к геолокации запрещён. Показана карта по умолчанию.
          </Text>
        </View>
      )}
      {locationStatus === "error" && (
        <View style={[styles.locationNotice, { top: insets.top + 10 }]}>
          <Ionicons name="alert-circle-outline" size={16} color={Colors.light.textSecondary} />
          <Text style={styles.locationNoticeText}>
            Не удалось определить местоположение.
          </Text>
        </View>
      )}
      {locationStatus === "disabled" && (
        <View style={[styles.locationNotice, { top: insets.top + 10 }]}>
          <Ionicons name="alert-circle-outline" size={16} color={Colors.light.textSecondary} />
          <Text style={styles.locationNoticeText}>
            Службы геолокации выключены. Включите GPS, чтобы увидеть своё местоположение.
          </Text>
        </View>
      )}

      <Pressable
        style={[styles.locationButton, { bottom: insets.bottom + 90 }]}
        onPress={requestHighAccuracyFix}
      >
        {isLocating ? (
          <ActivityIndicator size="small" color={Colors.light.text} />
        ) : (
          <Ionicons name="locate" size={18} color={Colors.light.text} />
        )}
      </Pressable>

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
              setSelectedEventId(null);
            }}
          >
            <Text style={styles.selectedCardButtonText}>Подробнее</Text>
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
    paddingTop: 12,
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
    backgroundColor: Colors.light.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.light.tint,
    marginTop: 6,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    textAlign: "center",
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
  webViewWrap: {
    flex: 1,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  webView: {
    flex: 1,
    backgroundColor: "transparent",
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
    zIndex: 20,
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
  locationNotice: {
    position: "absolute",
    alignSelf: "center",
    zIndex: 20,
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  locationNoticeText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
  },
  locationButton: {
    position: "absolute",
    right: 16,
    zIndex: 30,
    backgroundColor: Colors.light.surface,
    borderRadius: 999,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.light.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
  },
});
