import React from "react";
import { View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

import { C } from "@/src/theme";

type Slice = { percent: number; color: string };

export default function Donut({
  slices,
  size = 148,
  thickness = 22,
}: {
  slices: Slice[];
  size?: number;
  thickness?: number;
}) {
  const r = (size - thickness) / 2;
  const circumference = 2 * Math.PI * r;
  let offset = 0;
  const visible = slices.filter((s) => s.percent > 0);

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={C.surfaceAlt}
            strokeWidth={thickness}
            fill="none"
          />
          {visible.map((s, i) => {
            const len = (s.percent / 100) * circumference;
            const dash = `${Math.max(0, len - 3)} ${circumference}`;
            const el = (
              <Circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={s.color}
                strokeWidth={thickness}
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                strokeLinecap="round"
                fill="none"
              />
            );
            offset += len;
            return el;
          })}
        </G>
      </Svg>
    </View>
  );
}
