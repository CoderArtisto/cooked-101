import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from "react-native-reanimated";

import { C } from "@/src/theme";

const COLORS = [C.pink, C.yellow, C.mint, C.purple, C.white];
const COUNT = 9;

function Particle({ index, trigger }: { index: number; trigger: number }) {
  const p = useSharedValue(0);
  const angle = (index / COUNT) * Math.PI * 2 + (index % 2 ? 0.4 : 0);
  const dist = 34 + (index % 3) * 12;

  useEffect(() => {
    if (trigger === 0) return;
    p.value = 0;
    p.value = withTiming(1, { duration: 620, easing: Easing.out(Easing.quad) });
  }, [trigger, p]);

  const style = useAnimatedStyle(() => ({
    opacity: p.value === 0 ? 0 : 1 - p.value,
    transform: [
      { translateX: Math.cos(angle) * dist * p.value },
      { translateY: Math.sin(angle) * dist * p.value - 8 * p.value },
      { scale: 0.6 + (1 - p.value) * 0.8 },
      { rotate: `${p.value * 220}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.dot,
        { backgroundColor: COLORS[index % COLORS.length], borderRadius: index % 2 ? 2 : 5 },
        style,
      ]}
    />
  );
}

export default function Confetti({ trigger }: { trigger: number }) {
  return (
    <View style={styles.host}>
      {Array.from({ length: COUNT }).map((_, i) => (
        <Particle key={i} index={i} trigger={trigger} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },
  dot: { position: "absolute", width: 9, height: 9 },
});
