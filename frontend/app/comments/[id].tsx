import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Platform } from "react-native";

import { apiGet, apiPost } from "@/src/api";
import { useSession } from "@/src/session";
import { useToast } from "@/src/components/Toast";
import { C, F, R, S, timeAgo } from "@/src/theme";

type CommentRow = {
  id: string;
  persona: string;
  text: string;
  user_id: string;
  created_at: string;
};

export default function Comments() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { show } = useToast();

  const [rows, setRows] = useState<CommentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiGet(`/memes/${id}/comments`);
        setRows(res.comments);
      } catch {}
      setLoading(false);
    })();
  }, [id]);

  const send = async () => {
    if (!session || !text.trim()) return;
    setSending(true);
    try {
      const res = await apiPost(`/memes/${id}/comments`, {
        user_id: session.user_id,
        text,
      });
      setRows((r) => [...r, res]);
      setText("");
    } catch (e: any) {
      show(e?.message ?? "Could not post comment", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.root} testID="comments-screen">
      <View style={[styles.header, { paddingTop: insets.top + S.md }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>ANONYMOUS THREAD</Text>
          <Text style={styles.title}>Comments</Text>
        </View>
        <Pressable testID="comments-close-button" style={styles.closeBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={20} color={C.ink} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={S.lg}
      >
        {loading ? (
          <ActivityIndicator color={C.pink} size="large" style={{ marginTop: S.xxl }} />
        ) : (
          <FlatList
            testID="comments-list"
            data={rows}
            keyExtractor={(c) => c.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.empty} testID="comments-empty">
                <Text style={{ fontSize: 36 }}>💬</Text>
                <Text style={styles.emptyTitle}>No comments yet</Text>
                <Text style={styles.emptySub}>Be the first to say something funny.</Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.bubble} testID={`comment-${item.id}`}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.persona.slice(0, 1)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.bubbleHead}>
                    <Text style={styles.persona}>{item.persona}</Text>
                    <Text style={styles.time}>{timeAgo(item.created_at)}</Text>
                  </View>
                  <Text style={styles.text}>{item.text}</Text>
                </View>
              </View>
            )}
          />
        )}

        <View style={[styles.inputBar, { paddingBottom: insets.bottom + S.md }]}>
          <TextInput
            testID="comment-input"
            value={text}
            onChangeText={setText}
            placeholder="Add a comment…"
            placeholderTextColor={C.muted}
            maxLength={200}
            style={styles.input}
            onSubmitEditing={send}
            returnKeyType="send"
          />
          <Pressable
            testID="send-comment-button"
            onPress={send}
            disabled={sending || !text.trim()}
            style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.5 }]}
          >
            {sending ? (
              <ActivityIndicator color={C.white} size="small" />
            ) : (
              <Ionicons name="send" size={17} color={C.white} />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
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
  list: { padding: S.xl, gap: S.md, maxWidth: 680, width: "100%", alignSelf: "center" },
  bubble: {
    flexDirection: "row",
    gap: S.md,
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.md,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: R.pill,
    backgroundColor: C.purple,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: F.xb, fontSize: 14, color: C.white },
  bubbleHead: { flexDirection: "row", alignItems: "center", gap: S.sm },
  persona: { fontFamily: F.b, fontSize: 13, color: C.text },
  time: { fontFamily: F.r, fontSize: 11, color: C.muted },
  text: { fontFamily: F.m, fontSize: 14, color: C.text, lineHeight: 20, marginTop: 2 },
  empty: { alignItems: "center", paddingVertical: S.xxxl, gap: S.sm },
  emptyTitle: { fontFamily: F.xb, fontSize: 18, color: C.text },
  emptySub: { fontFamily: F.r, fontSize: 13, color: C.muted },
  inputBar: {
    flexDirection: "row",
    gap: S.sm,
    paddingHorizontal: S.lg,
    paddingTop: S.md,
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: C.surface,
    alignItems: "center",
  },
  input: {
    flex: 1,
    height: 48,
    borderRadius: R.md,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: S.md,
    fontFamily: F.m,
    fontSize: 15,
    color: C.text,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: R.md,
    backgroundColor: C.pink,
    alignItems: "center",
    justifyContent: "center",
  },
});
