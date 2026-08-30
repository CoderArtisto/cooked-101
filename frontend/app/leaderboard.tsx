import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";

import { apiGet, mediaUri } from "@/src/api";
import { useSession } from "@/src/session";
import { C, F, R, S, shadow, timeAgo } from "@/src/theme";

type Row = {
  id: string;
  persona: string;
  media_url: string;
  media_type: string;
  caption: string;
  tags: string[];
  reaction_total: number;
  comment_count: number;
  created_at: string;
};

const MEDALS = ["🥇", "🥈", "🥉"];
const MEDAL_BG = [C.lightYellow, "#F2F0EC", C.lightPink];

export default function Leaderboard() {
  const { session } = useSession();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!session) return;
      try {
        const res = await apiGet(`/leaderboard?school_code=${encodeURIComponent(session.school_code)}`);
        setRows(res.memes);
      } catch {}
      setLoading(false);
    })();
  }, [session]);

  return (
    <View style={styles.root} testID="leaderboard-screen">
      <View style={[styles.header, { paddingTop: insets.top + S.md }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>THIS WEEK · {session?.school_code}</Text>
          <Text style={styles.title}>Top Memes 🏆</Text>
        </View>
        <Pressable testID="leaderboard-close-button" style={styles.closeBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={20} color={C.ink} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + S.xl }]}>
        {loading ? (
          <ActivityIndicator color={C.pink} size="large" style={{ marginTop: S.xxl }} />
        ) : rows.length === 0 ? (
          <View style={styles.empty} testID="leaderboard-empty">
            <Text style={{ fontSize: 42 }}>🫠</Text>
            <Text style={styles.emptyTitle}>No top memes this week</Text>
            <Text style={styles.emptySub}>Post something and claim rank #1.</Text>
          </View>
        ) : (
          rows.map((r, i) => (
            <Animated.View key={r.id} entering={FadeInDown.delay(i * 45).springify().damping(16)}>
              <Pressable
                testID={`leaderboard-row-${i + 1}`}
                style={[styles.row, i < 3 && { backgroundColor: MEDAL_BG[i] }]}
                onPress={() => router.push(`/comments/${r.id}`)}
              >
                <Text style={styles.rank}>{i < 3 ? MEDALS[i] : `#${i + 1}`}</Text>
                {r.media_type === "video" ? (
                  <View style={styles.thumbVideo}>
                    <Ionicons name="videocam" size={18} color={C.pink} />
                  </View>
                ) : (
                  <Image source={{ uri: mediaUri(r.media_url) }} style={styles.thumb} contentFit="cover" />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.caption} numberOfLines={2}>
                    {r.caption || "(no caption)"}
                  </Text>
                  <Text style={styles.meta}>
                    {r.persona} · {timeAgo(r.created_at)}
                  </Text>
                </View>
                <View style={styles.scoreWrap}>
                  <Text style={styles.score}>{r.reaction_total}</Text>
                  <Text style={styles.scoreLabel}>reacts</Text>
                </View>
              </Pressable>
            </Animated.View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: S.xl,
    paddingBottom: S.md,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  kicker: { fontFamily: F.b, fontSize: 11, letterSpacing: 1.2, color: C.pink },
  title: { fontFamily: F.xb, fontSize: 26, color: C.text, marginTop: 2 },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: R.pill,
    backgroundColor: C.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { padding: S.xl, gap: S.sm, maxWidth: 680, width: "100%", alignSelf: "center" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.md,
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.md,
    ...shadow,
  },
  rank: { fontFamily: F.xb, fontSize: 17, color: C.text, width: 30, textAlign: "center" },
  thumb: { width: 54, height: 54, borderRadius: R.md, backgroundColor: C.surfaceAlt },
  thumbVideo: {
    width: 54,
    height: 54,
    borderRadius: R.md,
    backgroundColor: C.lightPink,
    alignItems: "center",
    justifyContent: "center",
  },
  caption: { fontFamily: F.sb, fontSize: 14, color: C.text, lineHeight: 19 },
  meta: { fontFamily: F.r, fontSize: 11, color: C.muted, marginTop: 2 },
  scoreWrap: { alignItems: "center", minWidth: 44 },
  score: { fontFamily: F.xb, fontSize: 18, color: C.pink },
  scoreLabel: { fontFamily: F.m, fontSize: 9, color: C.muted },
  empty: { alignItems: "center", paddingVertical: S.xxxl, gap: S.sm },
  emptyTitle: { fontFamily: F.xb, fontSize: 20, color: C.text },
  emptySub: { fontFamily: F.r, fontSize: 13, color: C.muted },
});
