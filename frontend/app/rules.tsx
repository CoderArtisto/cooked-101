import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { C, F, R, S, shadow } from "@/src/theme";

const RULES = [
  {
    emoji: "🚫",
    color: C.lightPink,
    title: "No personal attacks",
    body: "Roast the situation, never the person. Naming and shaming classmates is not a meme.",
  },
  {
    emoji: "🛑",
    color: C.lightYellow,
    title: "No caste, religion or hate content",
    body: "Anything targeting an identity, community or religion gets removed instantly.",
  },
  {
    emoji: "🔒",
    color: C.lightMint,
    title: "No doxxing or private info",
    body: "No phone numbers, addresses, screenshots of private chats, or photos of people without consent.",
  },
  {
    emoji: "😂",
    color: "#F1EBFF",
    title: "Keep it funny, not cruel",
    body: "If it would ruin someone's day, it doesn't belong on MemeVote.",
  },
];

export default function Rules() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={styles.root} testID="rules-screen">
      <View style={[styles.header, { paddingTop: insets.top + S.md }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>SAFETY</Text>
          <Text style={styles.title}>Community Rules</Text>
        </View>
        <Pressable testID="rules-close-button" style={styles.closeBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={20} color={C.ink} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + S.xl }]}>
        {RULES.map((r) => (
          <View key={r.title} style={styles.card} testID={`rule-${r.title.split(" ")[1]}`}>
            <View style={[styles.iconBox, { backgroundColor: r.color }]}>
              <Text style={{ fontSize: 20 }}>{r.emoji}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{r.title}</Text>
              <Text style={styles.cardBody}>{r.body}</Text>
            </View>
          </View>
        ))}

        <View style={styles.noteBox}>
          <Text style={styles.noteTitle}>How moderation works</Text>
          <Text style={styles.noteBody}>
            A keyword filter blocks obvious slurs and abuse before a meme or comment goes live. Anyone
            can report a post from the feed — reports are anonymous, logged, and a meme is
            auto-hidden once it gets 3 reports.
          </Text>
        </View>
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
  scroll: { padding: S.xl, gap: S.md, maxWidth: 680, width: "100%", alignSelf: "center" },
  card: {
    flexDirection: "row",
    gap: S.md,
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.lg,
    ...shadow,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: R.md,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-4deg" }],
  },
  cardTitle: { fontFamily: F.b, fontSize: 15, color: C.text },
  cardBody: { fontFamily: F.r, fontSize: 13, color: C.muted, lineHeight: 19, marginTop: 4 },
  noteBox: {
    backgroundColor: C.lightMint,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.lg,
    marginTop: S.sm,
  },
  noteTitle: { fontFamily: F.xb, fontSize: 15, color: C.text },
  noteBody: { fontFamily: F.r, fontSize: 13, color: C.text, lineHeight: 19, marginTop: S.sm },
});
