import React, { type ReactNode } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeInUp, useReducedMotion } from "react-native-reanimated";

/**
 * One-shot data-arrival entrance: short fade + rise when a block first
 * appears (list rows, loaded sections). Not applied on every re-render —
 * a fresh mount only. Disabled under reduced motion.
 */
export function Enter({
  children,
  delay = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInUp.duration(260).delay(delay)}
      style={[{ width: "100%", maxWidth: "100%", minWidth: 0 }, style]}
    >
      {children}
    </Animated.View>
  );
}
