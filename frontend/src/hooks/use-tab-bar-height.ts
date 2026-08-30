import { useContext } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";

/** Height of the floating tab bar including the bottom safe-area inset. */
export function useTabBarHeight() {
  const insets = useSafeAreaInsets();
  const ctx = useContext(BottomTabBarHeightContext);
  return ctx ?? 64 + insets.bottom;
}
