import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import MemeCard, { Meme } from "@/src/components/MemeCard";
import { apiGet, apiPost } from "@/src/api";
import { useSession } from "@/src/session";
import { useToast } from "@/src/components/Toast";
import { useTabBarHeight } from "@/src/hooks/use-tab-bar-height";
import { C, F, R, S, ReactionKey } from "@/src/theme";

export default function FeedScreen() {
  const { session, ready } = useSession();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const { height: winH } = useWindowDimensions();
  const router = useRouter();
  const params = useLocalSearchParams<{ tag?: string }>();
  const { show } = useToast();

  const [memes, setMemes] = useState<Meme[]>([]);
  const [trending, setTrending] = useState<{ tag: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<FlatList<Meme>>(null);

  const tag = params.tag ?? "";
  const itemHeight = winH;

  const load = useCallback(
    async (silent?: boolean) => {
      if (!session) return;
      if (!silent) setLoading(true);
      try {
        const q = `?school_code=${encodeURIComponent(session.school_code)}&user_id=${session.user_id}${
          tag ? `&tag=${encodeURIComponent(tag)}` : ""
        }`;
        const [feed, pulse] = await Promise.all([
          apiGet(`/memes${q}`),
          apiGet(`/pulse?school_code=${encodeURIComponent(session.school_code)}`),
        ]);
        setMemes(feed.memes);
        setTrending(pulse.trending ?? []);
      } catch (e: any) {
        show(e?.message ?? "Chaos interrupted. Pull to retry.", "error");
      } finally {
        setLoading(false);
      }
    },
    [session, tag, show]
  );

  useFocusEffect(
    useCallback(() => {
      load(true);
    }, [load])
  );

  useEffect(() => {
    load();
    setActive(0);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [tag]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) return null;
  if (!session) return <Redirect href="/" />;

  const react = async (meme: Meme, key: ReactionKey) => {
    setMemes((prev) =>
      prev.map((m) => {
        if (m.id !== meme.id) return m;
        const has = m.my_reactions.includes(key);
        const delta = has ? -1 : 1;
        return {
          ...m,
          reactions: { ...m.reactions, [key]: Math.max(0, (m.reactions[key] ?? 0) + delta) },
          reaction_total: Math.max(0, m.reaction_total + delta),
          my_reactions: has ? m.my_reactions.filter((r) => r !== key) : [...m.my_reactions, key],
        };
      })
    );
    try {
      const res = await apiPost(`/memes/${meme.id}/react`, {
        user_id: session.user_id,
        reaction: key,
      });
      setMemes((prev) =>
        prev.map((m) =>
          m.id === meme.id
            ? {
                ...m,
                reactions: res.reactions,
                reaction_total: res.reaction_total,
                my_reactions: res.my_reactions,
              }
            : m
        )
      );
    } catch {
      show("Could not save that reaction", "error");
      load(true);
    }
  };

  const report = async (meme: Meme, reason: string) => {
    try {
      const res = await apiPost(`/memes/${meme.id}/report`, {
        user_id: session.user_id,
        reason,
      });
      show(res.hidden ? "Reported. This meme is now hidden." : "Reported. Thanks for keeping it clean.", "success");
      if (res.hidden) setMemes((prev) => prev.filter((m) => m.id !== meme.id));
    } catch {
      show("Could not send report", "error");
    }
  };

  const chips = [{ tag: "", count: 0 }, ...trending.slice(0, 10)];

  return (
    <View style={styles.root} testID="feed-screen">
      {loading ? (
        <View style={styles.center} testID="feed-loading">
          <ActivityIndicator size="large" color={C.pink} />
          <Text style={styles.loadingText}>Loading the chaos…</Text>
        </View>
      ) : memes.length === 0 ? (
        <View style={styles.center} testID="feed-empty">
          <Text style={styles.emptyEmoji}>🫥</Text>
          <Text style={styles.emptyTitle}>
            {tag ? `No memes tagged #${tag}` : "No memes yet"}
          </Text>
          <Text style={styles.emptySub}>
            {tag ? "Try another topic from Pulse." : "Be the first to drop one for your school."}
          </Text>
          <Pressable
            testID="empty-drop-meme-button"
            style={styles.emptyCta}
            onPress={() => router.push("/post")}
          >
            <Text style={styles.emptyCtaText}>Drop a Meme</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          testID="feed-list"
          data={memes}
          keyExtractor={(m) => m.id}
          pagingEnabled
          snapToInterval={itemHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: itemHeight, offset: itemHeight * i, index: i })}
          onMomentumScrollEnd={(e) =>
            setActive(Math.round(e.nativeEvent.contentOffset.y / itemHeight))
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={C.white}
              onRefresh={async () => {
                setRefreshing(true);
                await load(true);
                setRefreshing(false);
              }}
            />
          }
          renderItem={({ item, index }) => (
            <MemeCard
              meme={item}
              height={itemHeight}
              active={index === active}
              topInset={insets.top}
              bottomInset={tabBarHeight}
              onReact={(k) => react(item, k)}
              onReport={(reason) => report(item, reason)}
              onComments={() => router.push(`/comments/${item.id}`)}
              onTagPress={(t) => router.setParams({ tag: t })}
            />
          )}
        />
      )}

      <View style={[styles.header, { paddingTop: insets.top + S.sm }]}>
        {memes.length > 0 && !loading && (
          <LinearGradient
            colors={["rgba(23,23,23,0.5)", "transparent"]}
            style={styles.headerScrim}
          />
        )}
        <View style={styles.headerRow}>
          <View style={styles.brandRow}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoBadgeText}>MV</Text>
            </View>
            <Text style={[styles.brand, memes.length > 0 && !loading && styles.brandOnMedia]}>
              MemeVote
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              testID="header-leaderboard-button"
              style={styles.headerIcon}
              onPress={() => router.push("/leaderboard")}
            >
              <Ionicons name="trophy" size={16} color={C.ink} />
            </Pressable>
            <Pressable
              testID="header-pulse-button"
              style={styles.pulseShortcut}
              onPress={() => router.push("/pulse")}
            >
              <Ionicons name="pulse" size={15} color={C.white} />
              <Text style={styles.pulseShortcutText}>Pulse</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipRow}
          contentContainerStyle={styles.chipContent}
        >
          {chips.map((c) => {
            const selected = c.tag === tag;
            return (
              <Pressable
                key={c.tag || "all"}
                testID={`feed-chip-${c.tag || "all"}`}
                onPress={() => router.setParams({ tag: c.tag })}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {c.tag ? `#${c.tag}` : "All memes"}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#12100F" },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.bg,
    padding: S.xl,
    gap: S.sm,
  },
  loadingText: { fontFamily: F.sb, fontSize: 14, color: C.muted, marginTop: S.md },
  emptyEmoji: { fontSize: 52 },
  emptyTitle: { fontFamily: F.xb, fontSize: 22, color: C.text, textAlign: "center" },
  emptySub: { fontFamily: F.r, fontSize: 14, color: C.muted, textAlign: "center" },
  emptyCta: {
    marginTop: S.lg,
    height: 48,
    paddingHorizontal: S.xxl,
    borderRadius: R.md,
    backgroundColor: C.pink,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCtaText: { fontFamily: F.b, fontSize: 15, color: C.white },
  header: { position: "absolute", top: 0, left: 0, right: 0, pointerEvents: "box-none" },
  headerScrim: { ...StyleSheet.absoluteFillObject, pointerEvents: "none" },
  headerRow: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: S.lg,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: S.sm },
  logoBadge: {
    width: 30,
    height: 30,
    borderRadius: R.sm,
    backgroundColor: C.pink,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-6deg" }],
  },
  logoBadgeText: { fontFamily: F.xb, fontSize: 12, color: C.white },
  brand: { fontFamily: F.xb, fontSize: 17, color: C.text },
  brandOnMedia: { color: C.white },
  headerActions: { flexDirection: "row", alignItems: "center", gap: S.sm },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: R.pill,
    backgroundColor: C.yellow,
    alignItems: "center",
    justifyContent: "center",
  },
  pulseShortcut: {
    height: 36,
    paddingHorizontal: S.md,
    borderRadius: R.pill,
    backgroundColor: C.pink,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pulseShortcutText: { fontFamily: F.b, fontSize: 12, color: C.white },
  chipRow: { height: 56 },
  chipContent: { paddingHorizontal: S.lg, gap: S.sm, alignItems: "center" },
  chip: {
    height: 36,
    flexShrink: 0,
    paddingHorizontal: S.lg,
    borderRadius: R.pill,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.82)",
    borderWidth: 1,
    borderColor: C.border,
  },
  chipSelected: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontFamily: F.sb, fontSize: 13, color: C.ink },
  chipTextSelected: { color: C.white },
});
