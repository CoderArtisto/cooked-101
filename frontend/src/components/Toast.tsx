import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { C, F, R, S, shadow } from "@/src/theme";

type Kind = "info" | "success" | "error";
type Toast = { id: number; text: string; kind: Kind };

const ToastContext = createContext<{ show: (text: string, kind?: Kind) => void }>({
  show: () => {},
});

const BG: Record<Kind, string> = {
  info: C.lightYellow,
  success: C.lightMint,
  error: "#FFE9E9",
};
const EMOJI: Record<Kind, string> = { info: "✨", success: "🎉", error: "⚠️" };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);
  const insets = useSafeAreaInsets();

  const show = useCallback((text: string, kind: Kind = "info") => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <View style={[styles.host, { top: insets.top + S.sm }]}>
        {toasts.map((t) => (
          <Animated.View
            key={t.id}
            entering={FadeInUp.springify().damping(16)}
            exiting={FadeOutUp}
            testID="toast-message"
            style={[styles.toast, { backgroundColor: BG[t.kind] }]}
          >
            <Text style={styles.emoji}>{EMOJI[t.kind]}</Text>
            <Text style={styles.text} numberOfLines={3}>
              {t.text}
            </Text>
          </Animated.View>
        ))}
      </View>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: S.lg,
    right: S.lg,
    gap: S.sm,
    alignItems: "center",
    pointerEvents: "none",
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.sm,
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    maxWidth: 460,
    ...shadow,
  },
  emoji: { fontSize: 16 },
  text: { flex: 1, fontFamily: F.sb, fontSize: 13, color: C.text, lineHeight: 18 },
});
