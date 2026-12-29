import React, { useEffect, useRef, useState } from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

/**
 * Counts up to `value` with an ease-out when the value arrives/changes —
 * feedback tied to data, not decoration. Jumps straight to the value
 * under reduced motion. Driven by wall-clock intervals (not rAF) so it
 * still lands on the final value in background tabs where rAF pauses.
 */
export function AnimatedNumber({
  value,
  style,
}: {
  value: number;
  style?: StyleProp<TextStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(reduceMotion ? value : 0);
  const previousRef = useRef(0);

  useEffect(() => {
    if (reduceMotion) {
      previousRef.current = value;
      setDisplay(value);
      return;
    }
    const from = previousRef.current;
    if (from === value) {
      setDisplay(value);
      return;
    }
    const duration = 650;
    const start = Date.now();
    const timer = setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (t >= 1) {
        clearInterval(timer);
        previousRef.current = value;
        setDisplay(value);
      }
    }, 16);
    return () => {
      clearInterval(timer);
      previousRef.current = value;
    };
  }, [value, reduceMotion]);

  return <Text style={style}>{display}</Text>;
}
