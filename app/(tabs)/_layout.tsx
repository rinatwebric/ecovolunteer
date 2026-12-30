import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import { NativeTabs, Icon, Label } from "expo-router/unstable-native-tabs";
import { BlurView } from "expo-blur";
import { Platform, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { usePreferences } from "@/lib/preferences";
import { useLayoutMode } from "@/lib/layout";
import { DesktopSidebar } from "@/components/DesktopSidebar";

function NativeTabLayout() {
  const { t } = usePreferences();
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "leaf", selected: "leaf.fill" }} />
        <Label>{t("tab.events")}</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="map">
        <Icon sf={{ default: "map", selected: "map.fill" }} />
        <Label>{t("tab.map")}</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="leaderboard">
        <Icon sf={{ default: "trophy", selected: "trophy.fill" }} />
        <Label>{t("tab.leaderboard")}</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <Icon sf={{ default: "person", selected: "person.fill" }} />
        <Label>{t("tab.profile")}</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function AnimatedTabIcon({
  focused,
  color,
  size,
  name,
}: {
  focused: boolean;
  color: string;
  size: number;
  name: React.ComponentProps<typeof Ionicons>["name"];
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(focused && !reduceMotion ? 1.18 : 1);

  useEffect(() => {
    scale.value = withSpring(focused && !reduceMotion ? 1.18 : 1, {
      damping: 15,
      stiffness: 320,
    });
  }, [focused, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Ionicons name={name} size={size} color={color} />
    </Animated.View>
  );
}

function ClassicTabLayout() {
  const { theme, t } = usePreferences();
  // Tab bar colors come from the selected theme (light/dark/system via
  // preferences), so the bar matches the screens instead of flipping
  // black whenever the OS alone is in dark mode.
  const isWeb = Platform.OS === "web";
  const isIOS = Platform.OS === "ios";
  const { isDesktop } = useLayoutMode();
  const showSidebar = isWeb && isDesktop;

  return (
    <View style={showSidebar ? styles.shellRow : styles.shellColumn}>
      {showSidebar ? <DesktopSidebar /> : null}
      <View style={styles.shellContent}>
        <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.tabIconSelected,
        tabBarInactiveTintColor: theme.tabIconDefault,
        tabBarStyle: {
          position: "absolute" as const,
          backgroundColor: isIOS ? "transparent" : theme.surface,
          borderTopWidth: 1,
          borderTopColor: theme.border,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
          ...(showSidebar ? { display: "none" as const } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint="light"
              style={StyleSheet.absoluteFill}
            />
          ) : isWeb ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: theme.surface },
              ]}
            />
          ) : null,
        tabBarLabelStyle: {
          fontFamily: "Inter_500Medium",
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tab.events"),
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon focused={focused} color={color} size={size} name="leaf-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: t("tab.map"),
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon focused={focused} color={color} size={size} name="map-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: t("tab.leaderboard"),
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon focused={focused} color={color} size={size} name="trophy-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("tab.profile"),
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon focused={focused} color={color} size={size} name="person-outline" />
          ),
        }}
      />
        </Tabs>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shellRow: { flex: 1, flexDirection: "row" },
  shellColumn: { flex: 1 },
  shellContent: { flex: 1, minWidth: 0 },
});

export default function TabLayout() {
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
