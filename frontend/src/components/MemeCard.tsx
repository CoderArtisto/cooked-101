import React, { useEffect, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { VideoView, useVideoPlayer } from "expo-video";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import Confetti from "./Confetti";
import { C, F, R, REACTIONS, S, ReactionKey, tagColor, timeAgo } from "@/src/theme";
import { mediaUri } from "@/src/api";

export type Meme = {
  id: string;
  persona: string;
  media_url: string;
  media_type: string;
  caption: string;
  tags: string[];
  mood: string;
  reactions: Record<string, number>;
  reaction_total: number;
  comment_count: number;
  created_at: string;
  my_reactions: string[];
};

const REPORT_REASONS = [
  "Personal attack",
  "Hate / caste / religion",
  "Doxxing or private info",
  "Just not funny, it's cruel",
];

function VideoMedia({ uri, active }: { uri: string; active: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
  });

  useEffect(() => {
    try {
      if (active) player.play();
      else player.pause();
    } catch {}
  }, [active, player]);

  return (
    <VideoView
      style={StyleSheet.absoluteFill}
      player={player}
      nativeControls={false}
      contentFit="contain"
    />
  );
}

function ReactionButton({
  item,
  count,
  mine,
  onPress,
}: {
  item: (typeof REACTIONS)[number];
  count: number;
  mine: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const [burst, setBurst] = useState(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handle = () => {
    scale.value = withSequence(
      withTiming(1.28, { duration: 110 }),
      withSpring(1, { damping: 8, stiffness: 220 })
    );
    if (!mine) setBurst((b) => b + 1);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <View style={styles.railItem}>
      <Confetti trigger={burst} />
      <Animated.View style={style}>
        <Pressable
          testID={`reaction-${item.key.toLowerCase()}-button`}
          onPress={handle}
          style={[
            styles.reactionPill,
            mine && { backgroundColor: item.color, borderColor: C.ink },
          ]}
        >
          <Text style={styles.reactionEmoji}>{item.emoji}</Text>
          <Text numberOfLines={1} style={[styles.reactionLabel, mine && { color: C.ink }]}>
            {item.label}
          </Text>
        </Pressable>
      </Animated.View>
      <Text testID={`reaction-${item.key.toLowerCase()}-count`} style={styles.reactionCount}>
        {count}
      </Text>
    </View>
  );
}

export default function MemeCard({
  meme,
  height,
  active,
  topInset,
  bottomInset,
  onReact,
  onReport,
  onComments,
  onTagPress,
}: {
  meme: Meme;
  height: number;
  active: boolean;
  topInset: number;
  bottomInset: number;
  onReact: (key: ReactionKey) => void;
  onReport: (reason: string) => void;
  onComments: () => void;
  onTagPress: (tag: string) => void;
}) {
  const [reportOpen, setReportOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const uri = useRef(mediaUri(meme.media_url)).current;

  return (
    <View style={[styles.card, { height }]} testID={`meme-card-${meme.id}`}>
      <View style={styles.mediaWrap}>
        {meme.media_type === "video" ? (
          <VideoMedia uri={uri} active={active} />
        ) : broken ? (
          <View style={styles.brokenMedia}>
            <Text style={styles.brokenEmoji}>🖼️</Text>
            <Text style={styles.brokenText}>This meme could not load</Text>
          </View>
        ) : (
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            transition={220}
            onError={() => setBroken(true)}
          />
        )}
      </View>

      <LinearGradient
        colors={["rgba(23,23,23,0.55)", "transparent"]}
        style={[styles.topScrim, { height: topInset + 132 }]}
      />
      <LinearGradient
        colors={["transparent", "rgba(23,23,23,0.35)", "rgba(23,23,23,0.86)"]}
        style={[styles.bottomScrim, { height: height * 0.46 }]}
      />

      <View style={[styles.rail, { bottom: bottomInset + 96 }]}>
        {REACTIONS.map((r) => (
          <ReactionButton
            key={r.key}
            item={r}
            count={meme.reactions?.[r.key] ?? 0}
            mine={meme.my_reactions?.includes(r.key)}
            onPress={() => onReact(r.key)}
          />
        ))}
        <Pressable testID="comments-button" onPress={onComments} style={styles.iconBtn}>
          <Ionicons name="chatbubble-ellipses" size={20} color={C.white} />
          <Text style={styles.iconBtnText}>{meme.comment_count}</Text>
        </Pressable>
        <Pressable
          testID="report-button"
          onPress={() => setReportOpen(true)}
          style={styles.iconBtn}
        >
          <Ionicons name="flag-outline" size={19} color={C.white} />
        </Pressable>
      </View>

      <View style={[styles.info, { bottom: bottomInset + 20 }]}>
        <View style={styles.personaRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{meme.persona.slice(0, 1)}</Text>
          </View>
          <Text testID="meme-persona" style={styles.persona} numberOfLines={1}>
            {meme.persona}
          </Text>
          <View style={styles.dot} />
          <Text style={styles.time}>{timeAgo(meme.created_at)}</Text>
        </View>
        {!!meme.caption && (
          <Text testID="meme-caption" style={styles.caption} numberOfLines={3}>
            {meme.caption}
          </Text>
        )}
        {meme.tags?.length > 0 && (
          <View style={styles.tagRow}>
            {meme.tags.map((t) => (
              <Pressable
                key={t}
                testID={`meme-tag-${t}`}
                onPress={() => onTagPress(t)}
                style={[styles.tag, { backgroundColor: tagColor(t) }]}
              >
                <Text style={styles.tagText}>#{t}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <Modal visible={reportOpen} transparent animationType="fade" onRequestClose={() => setReportOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setReportOpen(false)} />
        <View style={[styles.reportSheet, { paddingBottom: bottomInset + S.xl }]} testID="report-sheet">
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Report this meme</Text>
          <Text style={styles.sheetSub}>Reports are anonymous and logged for moderation.</Text>
          {REPORT_REASONS.map((reason) => (
            <Pressable
              key={reason}
              testID={`report-reason-${reason.split(" ")[0].toLowerCase()}`}
              style={styles.reasonRow}
              onPress={() => {
                setReportOpen(false);
                onReport(reason);
              }}
            >
              <Text style={styles.reasonText}>{reason}</Text>
              <Ionicons name="chevron-forward" size={16} color={C.muted} />
            </Pressable>
          ))}
          <Pressable
            testID="report-cancel-button"
            style={styles.cancelBtn}
            onPress={() => setReportOpen(false)}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: "100%", backgroundColor: "#12100F", overflow: "hidden" },
  mediaWrap: { ...StyleSheet.absoluteFillObject, backgroundColor: "#12100F" },
  brokenMedia: { flex: 1, alignItems: "center", justifyContent: "center", gap: S.sm },
  brokenEmoji: { fontSize: 44 },
  brokenText: { fontFamily: F.sb, fontSize: 14, color: "rgba(255,255,255,0.75)" },
  topScrim: { position: "absolute", top: 0, left: 0, right: 0, pointerEvents: "none" },
  bottomScrim: { position: "absolute", bottom: 0, left: 0, right: 0, pointerEvents: "none" },
  rail: { position: "absolute", right: S.md, alignItems: "center", gap: S.sm },
  railItem: { alignItems: "center", width: 78 },
  reactionPill: {
    minWidth: 74,
    height: 34,
    borderRadius: R.pill,
    paddingHorizontal: S.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
  },
  reactionEmoji: { fontSize: 13 },
  reactionLabel: { fontFamily: F.b, fontSize: 10, color: C.white },
  reactionCount: { fontFamily: F.sb, fontSize: 11, color: "rgba(255,255,255,0.9)", marginTop: 2 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: R.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  iconBtnText: { fontFamily: F.sb, fontSize: 10, color: C.white },
  info: { position: "absolute", left: S.lg, right: 100, gap: S.sm },
  personaRow: { flexDirection: "row", alignItems: "center", gap: S.sm },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: R.pill,
    backgroundColor: C.pink,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: F.xb, color: C.white, fontSize: 14 },
  persona: { fontFamily: F.b, fontSize: 14, color: C.white, flexShrink: 1 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.6)" },
  time: { fontFamily: F.r, fontSize: 12, color: "rgba(255,255,255,0.8)" },
  caption: { fontFamily: F.m, fontSize: 15, color: C.white, lineHeight: 21 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: S.sm },
  tag: { paddingHorizontal: S.md, height: 28, borderRadius: R.pill, justifyContent: "center" },
  tagText: { fontFamily: F.sb, fontSize: 12, color: C.ink },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(23,23,23,0.5)" },
  reportSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.surface,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    padding: S.xl,
    gap: S.sm,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    alignSelf: "center",
    marginBottom: S.sm,
  },
  sheetTitle: { fontFamily: F.xb, fontSize: 20, color: C.text },
  sheetSub: { fontFamily: F.r, fontSize: 13, color: C.muted, marginBottom: S.sm },
  reasonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    minHeight: 48,
  },
  reasonText: { fontFamily: F.sb, fontSize: 14, color: C.text },
  cancelBtn: { alignItems: "center", paddingVertical: S.md, marginTop: S.xs },
  cancelText: { fontFamily: F.sb, fontSize: 14, color: C.muted },
});
