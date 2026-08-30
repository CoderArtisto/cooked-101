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
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Donut from "@/src/components/Donut";
import { apiGet } from "@/src/api";
import { useSession } from "@/src/session";
import { useToast } from "@/src/components/Toast";
import { useTabBarHeight } from "@/src/hooks/use-tab-bar-height";
import { C, F, R, S, shadow } from "@/src/theme";

type Mood = { key: string; label: string; emoji: string; color: string; count: number; percent: number };
type Pulse = {
  window: string;
  total_memes: number;
  moods: Mood[];
  trending: { tag: string; count: number }[];
  stats: { memes_today: number; memes_week: number; reactions_week: number; active_memers: number };
  headline: string;
};

const PILL_COLORS = [C.pink, C.yellow, C.mint, C.purple];

export default function PulseScreen() {
  const { session, ready } = useSession();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const router = useRouter();
  const { show } = useToast();

  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    try {
      const data = await apiGet(`/pulse?school_code=${encodeURIComponent(session.school_code)}`);
      setPulse(data);
    } catch (e: any) {
      show(e?.message ?? "Could not load Pulse", "error");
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

  const maxTag = pulse?.trending?.[0]?.count ?? 1;

  return (
    <View style={styles.root} testID="pulse-screen">
      <View style={[styles.header, { paddingTop: insets.top + S.md }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.kicker}>MEME PULSE · {session.school_code}</Text>
            <Text style={styles.title}>{pulse?.headline ?? "Reading the room…"}</Text>
          </View>
          <Pressable
            testID="pulse-leaderboard-button"
            style={styles.trophyBtn}
            onPress={() => router.push("/leaderboard")}
          >
            <Ionicons name="trophy" size={18} color={C.ink} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        testID="pulse-scroll"
        contentContainerStyle={[styles.scroll, { paddingBottom: tabBarHeight + S.xl }]}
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
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={C.pink} />
          </View>
        ) : !pulse ? null : (
          <>
            <Animated.View entering={FadeInDown.springify().damping(16)} style={styles.tickerRow}>
              {[
                { label: "TODAY", value: pulse.stats.memes_today, color: C.lightPink },
                { label: "THIS WEEK", value: pulse.stats.memes_week, color: C.lightYellow },
                { label: "REACTIONS", value: pulse.stats.reactions_week, color: C.lightMint },
                { label: "MEMERS", value: pulse.stats.active_memers, color: "#F1EBFF" },
              ].map((t) => (
                <View key={t.label} style={[styles.ticker, { backgroundColor: t.color }]}>
                  <Text testID={`ticker-${t.label.toLowerCase().replace(" ", "-")}`} style={styles.tickerValue}>
                    {t.value}
                  </Text>
                  <Text style={styles.tickerLabel}>{t.label}</Text>
                </View>
              ))}
            </Animated.View>

            <Animated.View
              entering={FadeInDown.delay(90).springify().damping(16)}
              style={styles.card}
              testID="mood-meter-card"
            >
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Mood Meter</Text>
                <View style={styles.livePill}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
              </View>
              <Text style={styles.cardSub}>
                Based on memes posted {pulse.window} in your school.
              </Text>

              {pulse.total_memes === 0 ? (
                <View style={styles.emptyMood}>
                  <Text style={styles.emptyEmoji}>🌵</Text>
                  <Text style={styles.emptyText}>Quiet campus. Nobody has posted yet.</Text>
                </View>
              ) : (
                <>
                  <View style={styles.donutRow}>
                    <View style={styles.donutWrap}>
                      <Donut
                        slices={pulse.moods.map((m) => ({ percent: m.percent, color: m.color }))}
                      />
                      <View style={styles.donutCenter}>
                        <Text style={styles.donutBig}>{pulse.moods[0]?.percent ?? 0}%</Text>
                        <Text style={styles.donutSmall}>{pulse.moods[0]?.label ?? ""}</Text>
                      </View>
                    </View>
                    <View style={styles.legend}>
                      {pulse.moods.map((m) => (
                        <View key={m.key} style={styles.legendRow} testID={`mood-${m.key}`}>
                          <View style={[styles.swatch, { backgroundColor: m.color }]} />
                          <Text style={styles.legendLabel}>
                            {m.emoji} {m.label}
                          </Text>
                          <Text style={styles.legendPct}>{m.percent}%</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={styles.bars}>
                    {pulse.moods.map((m) => (
                      <View key={m.key} style={styles.barRow}>
                        <Text style={styles.barLabel}>{m.label}</Text>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              { width: `${m.percent}%`, backgroundColor: m.color },
                            ]}
                          />
                        </View>
                        <Text style={styles.barValue}>{m.count}</Text>
                      </View>
                    ))}
                  </View>
                </>
              )}
            </Animated.View>

            <Animated.View
              entering={FadeInDown.delay(160).springify().damping(16)}
              style={styles.card}
              testID="trending-topics-card"
            >
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Trending Topics</Text>
                <Text style={styles.cardMeta}>last 7 days</Text>
              </View>
              <Text style={styles.cardSub}>Tap a topic to filter the feed.</Text>

              {pulse.trending.length === 0 ? (
                <Text style={styles.emptyText}>No tags yet. Add tags when you post.</Text>
              ) : (
                <View style={styles.pillWrap}>
                  {pulse.trending.map((t, i) => {
                    const weight = t.count / maxTag;
                    const big = weight > 0.66;
                    return (
                      <Pressable
                        key={t.tag}
                        testID={`trending-${t.tag}`}
                        onPress={() => router.push(`/feed?tag=${encodeURIComponent(t.tag)}`)}
                        style={({ pressed }) => [
                          styles.topicPill,
                          {
                            backgroundColor: PILL_COLORS[i % PILL_COLORS.length],
                            height: big ? 46 : weight > 0.33 ? 40 : 34,
                            paddingHorizontal: big ? S.lg : S.md,
                          },
                          pressed && { transform: [{ scale: 0.97 }] },
                        ]}
                      >
                        <Text
                          style={[
                            styles.topicText,
                            { fontSize: big ? 16 : weight > 0.33 ? 14 : 13 },
                            (PILL_COLORS[i % PILL_COLORS.length] === C.pink ||
                              PILL_COLORS[i % PILL_COLORS.length] === C.purple) && {
                              color: C.white,
                            },
                          ]}
                        >
                          #{t.tag}
                        </Text>
                        <View
                          style={[
                            styles.topicCount,
                            (PILL_COLORS[i % PILL_COLORS.length] === C.pink ||
                              PILL_COLORS[i % PILL_COLORS.length] === C.purple) && {
                              backgroundColor: "rgba(255,255,255,0.28)",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.topicCountText,
                              (PILL_COLORS[i % PILL_COLORS.length] === C.pink ||
                                PILL_COLORS[i % PILL_COLORS.length] === C.purple) && {
                                color: C.white,
                              },
                            ]}
                          >
                            {t.count}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(220).springify().damping(16)}>
              <Pressable
                testID="pulse-see-leaderboard-button"
                style={styles.bigLink}
                onPress={() => router.push("/leaderboard")}
              >
                <View style={styles.bigLinkIcon}>
                  <Text style={{ fontSize: 20 }}>🏆</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bigLinkTitle}>Top memes this week</Text>
                  <Text style={styles.bigLinkSub}>Ranked by reactions in {session.school_code}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </Pressable>
            </Animated.View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    paddingHorizontal: S.xl,
    paddingBottom: S.md,
    backgroundColor: C.bg,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTop: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  kicker: { fontFamily: F.b, fontSize: 11, letterSpacing: 1.2, color: C.pink },
  title: { fontFamily: F.xb, fontSize: 26, color: C.text, marginTop: 2 },
  trophyBtn: {
    width: 40,
    height: 40,
    borderRadius: R.pill,
    backgroundColor: C.yellow,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { padding: S.xl, gap: S.lg, maxWidth: 680, width: "100%", alignSelf: "center" },
  center: { paddingVertical: S.xxxl, alignItems: "center" },
  tickerRow: { flexDirection: "row", flexWrap: "wrap", gap: S.sm },
  ticker: {
    width: "48%",
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: S.md,
    paddingHorizontal: S.md,
  },
  tickerValue: { fontFamily: F.xb, fontSize: 22, color: C.text },
  tickerLabel: { fontFamily: F.b, fontSize: 9, letterSpacing: 0.8, color: C.muted, marginTop: 2 },
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.lg,
    ...shadow,
  },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontFamily: F.xb, fontSize: 19, color: C.text },
  cardMeta: { fontFamily: F.m, fontSize: 11, color: C.muted },
  cardSub: { fontFamily: F.r, fontSize: 12, color: C.muted, marginTop: 4 },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: C.lightMint,
    paddingHorizontal: S.sm,
    height: 22,
    borderRadius: R.pill,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.mint },
  liveText: { fontFamily: F.b, fontSize: 9, letterSpacing: 0.8, color: C.ink },
  donutRow: { flexDirection: "row", alignItems: "center", gap: S.lg, marginTop: S.lg },
  donutWrap: { alignItems: "center", justifyContent: "center" },
  donutCenter: { position: "absolute", alignItems: "center", pointerEvents: "none" },
  donutBig: { fontFamily: F.xb, fontSize: 26, color: C.text },
  donutSmall: { fontFamily: F.sb, fontSize: 11, color: C.muted },
  legend: { flex: 1, gap: S.sm },
  legendRow: { flexDirection: "row", alignItems: "center", gap: S.sm },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  legendLabel: { fontFamily: F.sb, fontSize: 13, color: C.text, flex: 1 },
  legendPct: { fontFamily: F.xb, fontSize: 13, color: C.text },
  bars: { marginTop: S.lg, gap: S.sm },
  barRow: { flexDirection: "row", alignItems: "center", gap: S.sm },
  barLabel: { fontFamily: F.m, fontSize: 11, color: C.muted, width: 68 },
  barTrack: {
    flex: 1,
    height: 12,
    borderRadius: R.pill,
    backgroundColor: C.surfaceAlt,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: R.pill },
  barValue: { fontFamily: F.b, fontSize: 11, color: C.text, width: 24, textAlign: "right" },
  emptyMood: { alignItems: "center", paddingVertical: S.xl, gap: S.sm },
  emptyEmoji: { fontSize: 36 },
  emptyText: { fontFamily: F.m, fontSize: 13, color: C.muted, marginTop: S.md },
  pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: S.sm, marginTop: S.lg },
  topicPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.sm,
    borderRadius: R.pill,
  },
  topicText: { fontFamily: F.b, color: C.ink },
  topicCount: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: R.pill,
    backgroundColor: "rgba(23,23,23,0.12)",
  },
  topicCountText: { fontFamily: F.b, fontSize: 11, color: C.ink },
  bigLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.md,
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.lg,
    ...shadow,
  },
  bigLinkIcon: {
    width: 44,
    height: 44,
    borderRadius: R.md,
    backgroundColor: C.lightYellow,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-5deg" }],
  },
  bigLinkTitle: { fontFamily: F.b, fontSize: 15, color: C.text },
  bigLinkSub: { fontFamily: F.r, fontSize: 12, color: C.muted, marginTop: 2 },
});
