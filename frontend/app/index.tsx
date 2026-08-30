import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Redirect, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { C, F, R, S, shadow } from "@/src/theme";
import { useSession } from "@/src/session";

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session, ready, join } = useSession();
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!ready) {
    return (
      <View style={styles.loader} testID="onboarding-loading">
        <ActivityIndicator color={C.pink} size="large" />
      </View>
    );
  }
  if (session) return <Redirect href="/feed" />;

  const submit = async () => {
    setErr(null);
    if (username.trim().length < 2) return setErr("Pick a username with at least 2 characters");
    if (code.trim().length < 3) return setErr("School code needs at least 3 characters");
    setBusy(true);
    try {
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await join(username.trim(), code.trim());
      router.replace("/feed");
    } catch (e: any) {
      setErr(e?.message ?? "Could not join. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root} testID="onboarding-screen">
      <LinearGradient
        colors={[C.lightPink, C.bg, C.lightMint]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <View style={[styles.blob, styles.blobPink]} />
      <View style={[styles.blob, styles.blobYellow]} />

      <KeyboardAwareScrollView
        bottomOffset={S.xxl}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + S.xxl, paddingBottom: insets.bottom + S.xxl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={FadeInDown.delay(60).springify().damping(16)}>
          <View style={styles.logoRow}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoBadgeText}>MV</Text>
            </View>
            <Text style={styles.brand}>MemeVote</Text>
          </View>
          <Text style={styles.title}>Welcome to{"\n"}MemeVote</Text>
          <Text style={styles.sub}>
            Anonymous memes, only for your school. Drop one, react, and watch the Meme Pulse.
          </Text>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(160).springify().damping(16)}
          style={styles.card}
        >
          <Text style={styles.label}>Pick a username</Text>
          <TextInput
            testID="username-input"
            value={username}
            onChangeText={setUsername}
            placeholder="e.g. toaster_02"
            placeholderTextColor={C.muted}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={20}
            style={styles.input}
            returnKeyType="next"
          />
          <Text style={styles.hint}>Nobody sees this. You get a random meme persona.</Text>

          <Text style={[styles.label, { marginTop: S.lg }]}>School code</Text>
          <TextInput
            testID="school-code-input"
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            placeholder="DEMO01"
            placeholderTextColor={C.muted}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            style={styles.input}
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <Pressable testID="use-demo-code-button" onPress={() => setCode("DEMO01")}>
            <Text style={styles.demoLink}>Just exploring? Use DEMO01 →</Text>
          </Pressable>

          {!!err && (
            <Text testID="onboarding-error" style={styles.error}>
              {err}
            </Text>
          )}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(240).springify().damping(16)}>
          <Pressable
            testID="jump-in-button"
            onPress={submit}
            disabled={busy}
            style={({ pressed }) => [
              styles.cta,
              pressed && { transform: [{ scale: 0.98 }], opacity: 0.94 },
              busy && { opacity: 0.7 },
            ]}
          >
            {busy ? (
              <ActivityIndicator color={C.white} />
            ) : (
              <Text style={styles.ctaText}>Jump In  🚀</Text>
            )}
          </Pressable>
          <Text style={styles.footnote}>
            Keep it funny, not cruel. Hate, doxxing and personal attacks get removed.
          </Text>
        </Animated.View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  loader: { flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  scroll: { paddingHorizontal: S.xl, gap: S.xl, maxWidth: 560, width: "100%", alignSelf: "center" },
  blob: { position: "absolute", borderRadius: R.pill, opacity: 0.4 },
  blobPink: { width: 220, height: 220, backgroundColor: C.pink, top: -70, right: -60 },
  blobYellow: { width: 180, height: 180, backgroundColor: C.yellow, bottom: 40, left: -70 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: S.sm, marginBottom: S.xl },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: R.md,
    backgroundColor: C.pink,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-6deg" }],
  },
  logoBadgeText: { fontFamily: F.xb, fontSize: 15, color: C.white },
  brand: { fontFamily: F.xb, fontSize: 18, color: C.text },
  title: { fontFamily: F.xb, fontSize: 36, lineHeight: 40, color: C.text },
  sub: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: C.muted, marginTop: S.md },
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: S.xl,
    ...shadow,
  },
  label: { fontFamily: F.b, fontSize: 13, color: C.text, marginBottom: S.sm },
  input: {
    height: 52,
    borderRadius: R.md,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: S.lg,
    fontFamily: F.sb,
    fontSize: 16,
    color: C.text,
  },
  hint: { fontFamily: F.r, fontSize: 12, color: C.muted, marginTop: S.sm },
  demoLink: { fontFamily: F.sb, fontSize: 13, color: C.pink, marginTop: S.md },
  error: { fontFamily: F.sb, fontSize: 13, color: C.error, marginTop: S.md },
  cta: {
    height: 54,
    borderRadius: R.md,
    backgroundColor: C.pink,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  ctaText: { fontFamily: F.xb, fontSize: 17, color: C.white },
  footnote: {
    fontFamily: F.r,
    fontSize: 12,
    color: C.muted,
    textAlign: "center",
    marginTop: S.lg,
    lineHeight: 18,
  },
});
