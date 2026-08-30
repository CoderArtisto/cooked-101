import { Platform } from "react-native";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

export const API = `${BASE}/api`;

export function mediaUri(url: string) {
  if (!url) return "";
  return url.startsWith("http") ? url : `${BASE}${url}`;
}

async function handle(res: Response) {
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) msg = typeof body.detail === "string" ? body.detail : msg;
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}

export async function apiGet(path: string) {
  return handle(await fetch(`${API}${path}`));
}

export async function apiPost(path: string, body: any) {
  return handle(
    await fetch(`${API}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  );
}

export type PickedMedia = { uri: string; name: string; type: string; kind: "image" | "video" };

export async function uploadMedia(media: PickedMedia, userId: string) {
  const form = new FormData();
  if (Platform.OS === "web") {
    const blob = await (await fetch(media.uri)).blob();
    form.append("file", blob, media.name);
  } else {
    form.append("file", { uri: media.uri, name: media.name, type: media.type } as any);
  }
  form.append("user_id", userId);
  const res = await fetch(`${API}/upload`, { method: "POST", body: form });
  return handle(res) as Promise<{ url: string; media_type: "image" | "video" }>;
}
