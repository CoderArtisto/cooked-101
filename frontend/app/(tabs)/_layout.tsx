import React from "react";
import { Platform } from "react-native";
import { Tabs } from "expo-router";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { NativeTabs, Icon, Label } from "expo-router/unstable-native-tabs";

import { C, F } from "@/src/theme";

const isIOS26 =
  Platform.OS === "ios" && parseInt(String(Platform.Version), 10) >= 26;

export default function TabsLayout() {
  if (isIOS26) {
    return (
      <NativeTabs>
        <NativeTabs.Trigger name="feed">
          <Icon sf="play.rectangle.fill" drawable="ic_menu_slideshow" />
          <Label>Feed</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="post">
          <Icon sf="plus.circle.fill" drawable="ic_menu_add" />
          <Label>Post</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="pulse">
          <Icon sf="waveform.path.ecg" drawable="ic_menu_sort_by_size" />
          <Label>Pulse</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="profile">
          <Icon sf="person.fill" drawable="ic_menu_myplaces" />
          <Label>Profile</Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.ink,
        tabBarInactiveTintColor: "#9C978F",
        tabBarLabelStyle: { fontFamily: F.sb, fontSize: 11 },
        tabBarItemStyle: { alignSelf: "center" },
        tabBarStyle: {
          position: "absolute",
          backgroundColor: Platform.OS === "web" ? C.bg : "transparent",
          borderTopWidth: 1,
          borderTopColor: C.border,
          elevation: 0,
          ...(Platform.OS === "web" ? { height: 64 } : {}),
        },
        tabBarBackground: () =>
          Platform.OS === "web" ? null : (
            <BlurView
              tint="light"
              intensity={80}
              style={{ flex: 1, backgroundColor: "rgba(255,253,248,0.72)" }}
            />
          ),
      }}
    >
      <Tabs.Screen
        name="feed"
        options={{
          title: "Feed",
          tabBarButtonTestID: "tab-feed",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="flame" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="post"
        options={{
          title: "Post",
          tabBarButtonTestID: "tab-post",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="add-circle" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="pulse"
        options={{
          title: "Pulse",
          tabBarButtonTestID: "tab-pulse",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="pulse" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarButtonTestID: "tab-profile",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
