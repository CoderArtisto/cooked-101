import { Platform } from "react-native";

export const C = {  bg: "#FFFDF8",
  surface: "#FFFFFF",
  surfaceAlt: "#F5F2EC",
  text: "#171717",
  muted: "#6B6761",
  pink: "#FF5CCF",
  yellow: "#FFE45E",
  mint: "#55D6BE",
  purple: "#A78BFA",
  lightPink: "#FFF0FA",
  lightYellow: "#FFF9D9",
  lightMint: "#E9FBF7",
  border: "#E8E5E0",
  ink: "#171717",
  error: "#FF4D4D",
  white: "#FFFFFF",
};

export const F = {
  r: "PJS_400",
  m: "PJS_500",
  sb: "PJS_600",
  b: "PJS_700",
  xb: "PJS_800",
};

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const R = { sm: 8, md: 12, lg: 16, pill: 999 };

export const shadow: any = Platform.select({
  web: { boxShadow: "0 4px 12px rgba(23, 23, 23, 0.06)" },
  default: {
    shadowColor: "#171717",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
});

export type ReactionKey = "W" | "L" | "LMAO" | "SUS" | "BRO" | "NOWAY";

export const REACTIONS: { key: ReactionKey; label: string; emoji: string; color: string }[] = [
  { key: "W", label: "W", emoji: "🏆", color: C.mint },
  { key: "LMAO", label: "LMAO", emoji: "😂", color: C.yellow },
  { key: "SUS", label: "SUS", emoji: "🕵️", color: C.purple },
  { key: "BRO", label: "BRO", emoji: "🤝", color: C.pink },
  { key: "NOWAY", label: "NO WAY", emoji: "😱", color: C.purple },
  { key: "L", label: "L", emoji: "💀", color: C.surfaceAlt },
];

export const TAG_COLORS = [C.lightPink, C.lightYellow, C.lightMint, "#F1EBFF"];

export function tagColor(tag: string) {
  let h = 0;
  for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) % 997;
  return TAG_COLORS[h % TAG_COLORS.length];
}

export function timeAgo(iso: string) {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - then) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
