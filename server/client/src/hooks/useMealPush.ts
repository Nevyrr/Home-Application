import { useEffect } from "react";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { fetchWithAuth } from "../utils/authClient.ts";

const key = "meal-push-token";

async function register(token: string, enabled: boolean) {
  const response = await fetchWithAuth("/api/meal-device", {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, enabled }),
  });
  if (!response.ok) throw Error("Inscription aux notifications impossible");
  if (enabled) localStorage.setItem(key, token);
  else localStorage.removeItem(key);
}

export async function removeMealDevice() {
  const token = localStorage.getItem(key);
  if (token) await register(token, false);
}

export function useMealPush(userId: string | null, enabled: boolean) {
  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    const handles: PluginListenerHandle[] = [];
    const subscribe = async () => {
      if (!enabled) return removeMealDevice();
      const options: { vapidKey?: string; serviceWorkerRegistration?: ServiceWorkerRegistration } = {};
      if (!Capacitor.isNativePlatform()) {
        const config = import.meta.env.VITE_FIREBASE_CONFIG;
        if (!config || !import.meta.env.VITE_FIREBASE_VAPID_KEY || !("serviceWorker" in navigator)) return;
        const { getApps, initializeApp } = await import("firebase/app");
        if (!getApps().length) initializeApp(JSON.parse(config));
        options.vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
        await navigator.serviceWorker.register("/firebase-messaging-sw.js");
        options.serviceWorkerRegistration = await navigator.serviceWorker.ready;
      }
      const { FirebaseMessaging } = await import("@capacitor-firebase/messaging");
      const permission = await FirebaseMessaging.checkPermissions();
      if (disposed) return;
      if (permission.receive !== "granted") return removeMealDevice();
      const save = async ({ token }: { token: string }) => {
        if (disposed) return;
        if (localStorage.getItem(key) !== token) await removeMealDevice();
        if (!disposed) await register(token, true);
      };
      if (Capacitor.isNativePlatform()) {
        handles.push(await FirebaseMessaging.addListener("tokenReceived", event => void save(event).catch(console.warn)));
        if (disposed) { handles.forEach(handle => void handle.remove()); return; }
      }
      await save(await FirebaseMessaging.getToken(options));
    };
    void subscribe().catch(() => console.warn("Notifications indisponibles sur cet appareil."));
    return () => { disposed = true; handles.forEach(handle => void handle.remove()); };
  }, [enabled, userId]);
}
