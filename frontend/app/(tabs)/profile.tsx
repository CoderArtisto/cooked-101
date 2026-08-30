import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { apiGet, mediaUri } from "@/src/api";
import { useSession } from "@/src/session";
import { useToast } from "@/src/components/Toast";
import { useTabBarHeight } from "@/src/hooks/use-tab-bar-height";
import { C, F, R, S, shadow } from "@/src/theme";

type Profile = {
  username: string;
  persona: string;
  school_code: string;
  memes_posted: number;
  total_reactions: number;
  comments_made: number;
  top_tag: string | null;
  badges: { label: string; emoji: string; color: string }[];
  memes: { id: string; media_url: string; media_type: string; reaction_total: number }[];
};

export default function ProfileScreen() {
  const { session, ready, leave } = useSession();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const router = useRouter();
  const { show } = useToast();

  const [data, setData] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    try {
      const res = await apiGet(
        `/profile?school_code=${encodeURIComponent(session.school_code)}&user_id=${session.user_id}`
      );
      setData(res);
    } catch (e: any) {
      show(e?.message ?? "Could not load profile", "error");
    } finally {
      setLoading(false);
    }
  }, [session, show]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (!ready) return null;
  if (!session) return <Redirect href="/" />;

  return (
    <View style={styles.root} testID="profile-screen">
      <ScrollView
        contentContainerStyle={{ paddingBottom: tabBarHeight + S.xl }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={C.pink}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <LinearGradient
          colors={[C.lightPink, C.lightYellow]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + S.xl }]}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{session.persona.slice(0, 1)}</Text>
          </View>
          <Text testID="profile-username" style={styles.username}>
            @{session.username}
          </Text>
          <View style={styles.personaPill}>
            <Text style={styles.personaText}>{session.persona}</Text>
          </View>
          <Text testID="profile-school-code" style={styles.school}>
            School code · {session.school_code}
          </Text>
        </LinearGradient>

        <View style={styles.body}>
          {loading ? (
            <ActivityIndicator color={C.pink} size="large" style={{ marginTop: S.xl }} />
          ) : !data ? null : (
            <>
              <View style={styles.statRow}>
                <View style={[styles.statCard, { backgroundColor: C.lightPink }]}>
                  <Text testID="stat-memes-posted" style={styles.statValue}>
                    {data.memes_posted}
                  </Text>
                  <Text style={styles.statLabel}>Memes posted</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: C.lightMint }]}>
                  <Text testID="stat-total-reactions" style={styles.statValue}>
                    {data.total_reactions}
                  </Text>
                  <Text style={styles.statLabel}>Total reactions</Text>
                </View>
              </View>
              <View style={styles.statRow}>
                <View style={[styles.statCard, { backgroundColor: C.lightYellow }]}>
                  <Text testID="stat-top-tag" style={styles.statValueSmall}>
                    {data.top_tag ? `#${data.top_tag}` : "—"}
                  </Text>
                  <Text style={styles.statLabel}>Top tag</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: "#F1EBFF" }]}>
                  <Text style={styles.statValue}>{data.comments_made}</Text>
                  <Text style={styles.statLabel}>Comments</Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>Badges</Text>
              <View style={styles.badgeWrap} testID="profile-badges">
                {data.badges.map((b, i) => (
                  <View
                    key={b.label}
                    style={[
                      styles.badge,
                      { backgroundColor: b.color, transform: [{ rotate: i % 2 ? "2deg" : "-2deg" }] },
                    ]}
                  >
                    <Text style={styles.badgeEmoji}>{b.emoji}</Text>
                    <Text style={styles.badgeText}>{b.label}</Text>
                  </View>
                ))}
              </View>

              <Text style={styles.sectionTitle}>Your memes</Text>
              {data.memes.length === 0 ? (
                <Text style={styles.emptyText}>Nothing yet. Drop your first meme!</Text>
              ) : (
                <View style={styles.grid}>
                  {data.memes.map((m) => (
                    <Pressable
                      key={m.id}
                      testID={`profile-meme-${m.id}`}
                      style={styles.gridItem}
                      onPress={() => router.push(`/comments/${m.id}`)}
                    >
                      {m.media_type === "video" ? (
                        <View style={styles.videoTile}>
                          <Ionicons name="videocam" size={22} color={C.pink} />
                        </View>
                      ) : (
                        <Image
                          source={{ uri: mediaUri(m.media_url) }}
                          style={styles.gridImage}
                          contentFit="cover"
                        />
                      )}
                      <View style={styles.gridBadge}>
                        <Ionicons name="flame" size={11} color={C.white} />
                        <Text style={styles.gridBadgeText}>{m.reaction_total}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}

              <Pressable
                testID="rules-link-button"
                style={styles.linkRow}
                onPress={() => router.push("/rules")}
              >
                <View style={[styles.linkIcon, { backgroundColor: C.lightMint }]}>
                  <Ionicons name="shield-checkmark" size={18} color={C.ink} />
                </View>
                <Text style={styles.linkText}>Community rules & safety</Text>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </Pressable>

              <Pressable
                testID="leaderboard-link-button"
                style={styles.linkRow}
                onPress={() => router.push("/leaderboard")}
              >
                <View style={[styles.linkIcon, { backgroundColor: C.lightYellow }]}>
                  <Ionicons name="trophy" size={18} color={C.ink} />
                </View>
                <Text style={styles.linkText}>Top memes this week</Text>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </Pressable>

              <Pressable
                testID="switch-school-button"
                style={styles.leaveBtn}
                onPress={async () => {
                  await leave();
                  router.replace("/");
                }}
              >
                <Text style={styles.leaveText}>Switch school / username</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  hero: { alignItems: "center", paddingBottom: S.xl, paddingHorizontal: S.xl, gap: S.sm },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: R.pill,
    backgroundColor: C.pink,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: C.white,
  },
  avatarText: { fontFamily: F.xb, fontSize: 30, color: C.white },
  username: { fontFamily: F.xb, fontSize: 24, color: C.text },
  personaPill: {
    backgroundColor: C.white,
    borderRadius: R.pill,
    paddingHorizontal: S.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: C.border,
    transform: [{ rotate: "-2deg" }],
  },
  personaText: { fontFamily: F.b, fontSize: 13, color: C.text },
  school: { fontFamily: F.m, fontSize: 12, color: C.muted },
  body: { padding: S.xl, gap: S.md, maxWidth: 680, width: "100%", alignSelf: "center" },
  statRow: { flexDirection: "row", gap: S.md },
  statCard: {
    flex: 1,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.lg,
  },
  statValue: { fontFamily: F.xb, fontSize: 26, color: C.text },
  statValueSmall: { fontFamily: F.xb, fontSize: 18, color: C.text },
  statLabel: { fontFamily: F.m, fontSize: 11, color: C.muted, marginTop: 2 },
  sectionTitle: { fontFamily: F.xb, fontSize: 18, color: C.text, marginTop: S.lg },
  badgeWrap: { flexDirection: "row", flexWrap: "wrap", gap: S.sm },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: S.md,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.border,
  },
  badgeEmoji: { fontSize: 14 },
  badgeText: { fontFamily: F.b, fontSize: 13, color: C.ink },
  emptyText: { fontFamily: F.r, fontSize: 13, color: C.muted },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: S.sm },
  gridItem: {
    width: "31.5%",
    aspectRatio: 1,
    borderRadius: R.md,
    overflow: "hidden",
    backgroundColor: C.surfaceAlt,
    borderWidth: 1,
    borderColor: C.border,
  },
  gridImage: { width: "100%", height: "100%" },
  videoTile: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.lightPink },
  gridBadge: {
    position: "absolute",
    bottom: 6,
    left: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(23,23,23,0.66)",
    borderRadius: R.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  gridBadgeText: { fontFamily: F.b, fontSize: 10, color: C.white },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.md,
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.lg,
    minHeight: 64,
    marginTop: S.sm,
    ...shadow,
  },
  linkIcon: {
    width: 38,
    height: 38,
    borderRadius: R.md,
    alignItems: "center",
    justifyContent: "center",
  },
  linkText: { flex: 1, fontFamily: F.b, fontSize: 14, color: C.text },
  leaveBtn: { alignItems: "center", paddingVertical: S.lg, marginTop: S.sm },
  leaveText: { fontFamily: F.sb, fontSize: 13, color: C.muted },
});
