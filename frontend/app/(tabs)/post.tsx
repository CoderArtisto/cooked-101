import React, { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { apiPost, uploadMedia, PickedMedia } from "@/src/api";
import { useSession } from "@/src/session";
import { useToast } from "@/src/components/Toast";
import { useTabBarHeight } from "@/src/hooks/use-tab-bar-height";
import { C, F, R, S, shadow, tagColor } from "@/src/theme";

const MAX_BYTES = 5 * 1024 * 1024;
const SUGGESTED = ["physics-sir", "canteen", "exams", "monday", "homework", "wholesome", "chaos"];

export default function PostScreen() {
  const { session, ready } = useSession();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const router = useRouter();
  const { show } = useToast();

  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [caption, setCaption] = useState("");
  const [tagText, setTagText] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  if (!ready) return null;
  if (!session) return <Redirect href="/" />;

  const pick = async () => {
    if (Platform.OS !== "web") {
      let perm = await ImagePicker.getMediaLibraryPermissionsAsync();
      if (!perm.granted && perm.canAskAgain) {
        perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      }
      if (!perm.granted) {
        setBlocked(true);
        show("Gallery access is needed to pick a meme", "error");
        return;
      }
      setBlocked(false);
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      quality: 0.85,
      videoMaxDuration: 30,
    });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    if (a.fileSize && a.fileSize > MAX_BYTES) {
      show("File too large. Max 5MB.", "error");
      return;
    }
    const isVideo = a.type === "video";
    setMedia({
      uri: a.uri,
      name: a.fileName ?? `meme.${isVideo ? "mp4" : "jpg"}`,
      type: a.mimeType ?? (isVideo ? "video/mp4" : "image/jpeg"),
      kind: isVideo ? "video" : "image",
    });
  };

  const addTag = (raw: string) => {
    const t = raw.trim().toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/\s+/g, "-").slice(0, 20);
    if (!t) return;
    if (tags.length >= 3) return show("Max 3 tags", "info");
    if (tags.includes(t)) return;
    setTags([...tags, t]);
    setTagText("");
  };

  const submit = async () => {
    if (!media) return show("Pick an image or video first", "error");
    setBusy(true);
    try {
      const uploaded = await uploadMedia(media, session.user_id);
      await apiPost("/memes", {
        school_code: session.school_code,
        user_id: session.user_id,
        media_url: uploaded.url,
        media_type: uploaded.media_type,
        caption,
        tags,
      });
      if (Platform.OS !== "web")
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      show("Meme dropped 🎉", "success");
      setMedia(null);
      setCaption("");
      setTags([]);
      router.replace("/feed");
    } catch (e: any) {
      show(e?.message ?? "Could not post that meme", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root} testID="post-screen">
      <View style={[styles.header, { paddingTop: insets.top + S.md }]}>
        <Text style={styles.title}>Drop a Meme</Text>
        <Text style={styles.sub}>Anonymous. Only {session.school_code} sees it.</Text>
      </View>

      <KeyboardAwareScrollView
        bottomOffset={S.xxl}
        contentContainerStyle={[styles.scroll, { paddingBottom: tabBarHeight + 160 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable testID="pick-media-button" onPress={pick} style={styles.dropzone}>
          {media ? (
            media.kind === "image" ? (
              <Image source={{ uri: media.uri }} style={styles.preview} contentFit="cover" />
            ) : (
              <View style={styles.videoPreview}>
                <Ionicons name="videocam" size={40} color={C.pink} />
                <Text style={styles.videoText}>Video ready</Text>
              </View>
            )
          ) : (
            <View style={styles.dropInner}>
              <View style={styles.dropIcon}>
                <Ionicons name="cloud-upload" size={26} color={C.ink} />
              </View>
              <Text style={styles.dropTitle}>Tap to upload</Text>
              <Text style={styles.dropSub}>Image or short video · max 5MB</Text>
            </View>
          )}
        </Pressable>

        {media && (
          <Pressable testID="change-media-button" onPress={pick}>
            <Text style={styles.changeLink}>Change media</Text>
          </Pressable>
        )}

        {blocked && (
          <Pressable
            testID="open-settings-button"
            style={styles.settingsBtn}
            onPress={() => Linking.openSettings()}
          >
            <Ionicons name="settings-outline" size={16} color={C.ink} />
            <Text style={styles.settingsText}>Open Settings to allow gallery access</Text>
          </Pressable>
        )}

        <View style={styles.card}>
          <Text style={styles.label}>Caption (optional)</Text>
          <TextInput
            testID="caption-input"
            value={caption}
            onChangeText={setCaption}
            placeholder="physics sir when the bell rings…"
            placeholderTextColor={C.muted}
            multiline
            maxLength={200}
            style={styles.captionInput}
          />
          <Text style={styles.counter}>{caption.length}/200</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Tags (up to 3)</Text>
          <View style={styles.tagInputRow}>
            <TextInput
              testID="tag-input"
              value={tagText}
              onChangeText={setTagText}
              placeholder="canteen"
              placeholderTextColor={C.muted}
              autoCapitalize="none"
              style={styles.tagInput}
              onSubmitEditing={() => addTag(tagText)}
              returnKeyType="done"
            />
            <Pressable testID="add-tag-button" style={styles.addTagBtn} onPress={() => addTag(tagText)}>
              <Ionicons name="add" size={20} color={C.white} />
            </Pressable>
          </View>

          {tags.length > 0 && (
            <View style={styles.tagWrap}>
              {tags.map((t) => (
                <Pressable
                  key={t}
                  testID={`remove-tag-${t}`}
                  onPress={() => setTags(tags.filter((x) => x !== t))}
                  style={[styles.tagPill, { backgroundColor: tagColor(t) }]}
                >
                  <Text style={styles.tagPillText}>#{t}</Text>
                  <Ionicons name="close" size={13} color={C.ink} />
                </Pressable>
              ))}
            </View>
          )}

          <Text style={styles.suggestLabel}>Popular in schools</Text>
          <View style={styles.tagWrap}>
            {SUGGESTED.filter((s) => !tags.includes(s)).map((s) => (
              <Pressable
                key={s}
                testID={`suggested-tag-${s}`}
                onPress={() => addTag(s)}
                style={styles.suggestPill}
              >
                <Text style={styles.suggestText}>#{s}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Text style={styles.rulesNote}>
          Keyword filter is on. No personal attacks, hate or doxxing — those posts get blocked.
        </Text>
      </KeyboardAwareScrollView>

      <View style={[styles.ctaWrap, { bottom: tabBarHeight }]}>
        <LinearGradient
          colors={["rgba(255,253,248,0)", C.bg, C.bg]}
          style={styles.ctaFade}
        />
        <Pressable
          testID="post-meme-button"
          onPress={submit}
          disabled={busy}
          style={({ pressed }) => [
            styles.cta,
            pressed && { transform: [{ scale: 0.98 }] },
            (busy || !media) && { opacity: 0.6 },
          ]}
        >
          {busy ? (
            <ActivityIndicator color={C.white} />
          ) : (
            <Text style={styles.ctaText}>Post it 🔥</Text>
          )}
        </Pressable>
      </View>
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
  title: { fontFamily: F.xb, fontSize: 28, color: C.text },
  sub: { fontFamily: F.r, fontSize: 13, color: C.muted, marginTop: 2 },
  scroll: { padding: S.xl, gap: S.lg, maxWidth: 620, width: "100%", alignSelf: "center" },
  dropzone: {
    height: 260,
    borderRadius: R.lg,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: C.border,
    backgroundColor: C.surface,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  dropInner: { alignItems: "center", gap: S.sm },
  dropIcon: {
    width: 56,
    height: 56,
    borderRadius: R.md,
    backgroundColor: C.lightYellow,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-4deg" }],
  },
  dropTitle: { fontFamily: F.b, fontSize: 17, color: C.text, marginTop: S.sm },
  dropSub: { fontFamily: F.r, fontSize: 13, color: C.muted },
  preview: { width: "100%", height: "100%" },
  videoPreview: { alignItems: "center", gap: S.sm },
  videoText: { fontFamily: F.b, fontSize: 15, color: C.text },
  changeLink: { fontFamily: F.sb, fontSize: 13, color: C.pink, textAlign: "center" },
  settingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: S.sm,
    minHeight: 48,
    borderRadius: R.md,
    backgroundColor: C.lightYellow,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: S.lg,
  },
  settingsText: { fontFamily: F.sb, fontSize: 13, color: C.ink },
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.lg,
    ...shadow,
  },
  label: { fontFamily: F.b, fontSize: 13, color: C.text, marginBottom: S.sm },
  captionInput: {
    minHeight: 74,
    borderRadius: R.md,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.bg,
    padding: S.md,
    fontFamily: F.m,
    fontSize: 15,
    color: C.text,
    textAlignVertical: "top",
  },
  counter: { fontFamily: F.r, fontSize: 11, color: C.muted, alignSelf: "flex-end", marginTop: S.xs },
  tagInputRow: { flexDirection: "row", gap: S.sm },
  tagInput: {
    flex: 1,
    height: 48,
    borderRadius: R.md,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: S.md,
    fontFamily: F.sb,
    fontSize: 15,
    color: C.text,
  },
  addTagBtn: {
    width: 48,
    height: 48,
    borderRadius: R.md,
    backgroundColor: C.pink,
    alignItems: "center",
    justifyContent: "center",
  },
  tagWrap: { flexDirection: "row", flexWrap: "wrap", gap: S.sm, marginTop: S.md },
  tagPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: S.md,
    borderRadius: R.pill,
  },
  tagPillText: { fontFamily: F.b, fontSize: 13, color: C.ink },
  suggestLabel: { fontFamily: F.sb, fontSize: 12, color: C.muted, marginTop: S.lg },
  suggestPill: {
    height: 34,
    paddingHorizontal: S.md,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    justifyContent: "center",
  },
  suggestText: { fontFamily: F.m, fontSize: 13, color: C.muted },
  rulesNote: { fontFamily: F.r, fontSize: 12, color: C.muted, lineHeight: 18 },
  ctaWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: S.xl,
    paddingTop: S.xl,
    paddingBottom: S.lg,
    pointerEvents: "box-none",
  },
  ctaFade: { ...StyleSheet.absoluteFillObject, pointerEvents: "none" },
  cta: {
    width: "100%",
    maxWidth: 560,
    height: 54,
    borderRadius: R.md,
    backgroundColor: C.pink,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  ctaText: { fontFamily: F.xb, fontSize: 17, color: C.white },
});
