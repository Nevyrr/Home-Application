import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { useLocation, useNavigate } from "react-router-dom";
import { houseRequest } from "./useHouseData.ts";
import { actOnPost } from "../controllers/ReminderPostsController.ts";

const origin = "https://home-application.onrender.com";
const pending = "house-action";
const tagPath = /^\/nfc\/[a-f0-9-]{36}$/;
const mealPath = /^\/taco#meal\/([a-f0-9-]{36})\/(fed|later|open)$/;
let launched = false;
type Scan = { messages: string[]; minutes: number; name: string; page: string };

async function startTimer(scan: Scan, notify: (text: string) => void) {
  const ms = scan.minutes * 60_000;
  const title = "Minuteur terminé · " + scan.name;
  if (Capacitor.isNativePlatform()) {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    if ((await LocalNotifications.checkPermissions()).display === "granted") {
      await LocalNotifications.schedule({ notifications: [{
        id: 2_000_000 + Math.floor(Math.random() * 1_000_000), title,
        body: "Durée : " + scan.minutes + " min", schedule: { at: new Date(Date.now() + ms), allowWhileIdle: true },
      }] });
      return "Minuteur lancé pour " + scan.minutes + " min.";
    }
  }
  window.setTimeout(() => notify(title), ms);
  return "Minuteur de " + scan.minutes + " min lancé. Gardez cette page ouverte.";
}

export function useHouseActions(authenticated: boolean) {
  const navigate = useNavigate();
  const { pathname, hash, key } = useLocation();
  const [message, setMessage] = useState("");
  const handled = useRef("");
  const currentNavigate = useRef(navigate);
  currentNavigate.current = navigate;

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    let lastLink = "";
    let lastOpen = 0;
    const open = (link?: { url: string }) => {
      if (disposed || !link?.url.startsWith(origin + "/")) return;
      // A cold start can surface through both getLaunchUrl and appUrlOpen.
      if (lastLink === link.url && Date.now() - lastOpen < 2000) return;
      lastLink = link.url;
      lastOpen = Date.now();
      const path = link.url.slice(origin.length);
      if (path === "/vouchers" || path === "/reminders" || path === "/taco/nfc" || tagPath.test(path) || mealPath.test(path)) currentNavigate.current(path);
    };
    const listener = App.addListener("appUrlOpen", open);
    if (!launched) void App.getLaunchUrl().then(link => {
      if (!disposed && !launched) { launched = true; open(link); }
    });
    return () => { disposed = true; void listener.then(handle => handle.remove()); };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    const handles: Array<{ remove(): Promise<void> }> = [];
    async function listen() {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      if (disposed) return;
      await LocalNotifications.registerActionTypes({ types: [
        { id: "COCO", actions: [{ id: "fed", title: "Repas donné", foreground: true, requiresAuthentication: true }, { id: "later", title: "Dans 15 min", foreground: true, requiresAuthentication: true }] },
        { id: "TASK", actions: [{ id: "complete", title: "Terminer", foreground: true, requiresAuthentication: true }, { id: "postpone", title: "Demain", foreground: true, requiresAuthentication: true }] },
      ] });
      if (disposed) return;
      handles.push(await LocalNotifications.addListener("localNotificationActionPerformed", ({ actionId, notification }) => {
        if (disposed || !notification?.extra?._id || actionId === "dismiss") return;
        if (!/^[a-f0-9]{24}$/.test(notification.extra._id) || typeof notification.extra.updatedAt !== "string") return;
        currentNavigate.current("/reminders");
        if (actionId !== "complete" && actionId !== "postpone") return;
        if (!authenticated) return setMessage("Reconnectez-vous pour gérer la tâche.");
        void actOnPost(notification.extra, actionId).then(() =>
          setMessage(actionId === "complete" ? "Tâche terminée." : "Tâche reportée.")
        ).catch(e => setMessage(e.message));
      }));
      if (Capacitor.getPlatform() === "ios" && !disposed) {
        const { FirebaseMessaging } = await import("@capacitor-firebase/messaging");
        handles.push(await FirebaseMessaging.addListener("notificationActionPerformed", ({ actionId, notification }) => {
          const data = notification.data as { alertId?: string; voucherKey?: string; taskId?: string } | undefined;
          if (!disposed && data?.voucherKey && actionId !== "dismiss") return currentNavigate.current("/vouchers");
          if (!disposed && data?.taskId && actionId !== "dismiss") return currentNavigate.current("/reminders");
          const id = data?.alertId;
          if (!disposed && id && actionId !== "dismiss") currentNavigate.current("/taco#meal/" + id + "/" + (actionId === "tap" ? "open" : actionId));
        }));
      }
      if (disposed) handles.forEach(h => void h.remove());
    }
    void listen().catch(() => setMessage("Actions de notification indisponibles."));
    return () => { disposed = true; handles.forEach(h => void h.remove()); };
  }, [authenticated]);

  useEffect(() => {
    const visit = key + ":" + String(authenticated);
    if (handled.current === visit) return;
    handled.current = visit;
    const path = pathname + hash;
    if (pathname.startsWith("/nfc/") && !tagPath.test(path)) {
      setMessage("Lien NFC invalide.");
      navigate("/house", { replace: true });
      return;
    }
    if (path === "/taco/nfc" || tagPath.test(path) || mealPath.test(path)) {
      if (!Capacitor.isNativePlatform() && (window.top !== window || /^https?:/.test(document.referrer) && !mealPath.test(path))) {
        navigate("/house", { replace: true });
        return;
      }
      sessionStorage.setItem(pending, Date.now() + "|" + path);
      if (!authenticated) navigate("/login", { replace: true });
    }
    const value = sessionStorage.getItem(pending);
    if (!authenticated || !value) return;
    sessionStorage.removeItem(pending);
    const [when, target] = value.split("|");
    if (Date.now() - Number(when) > 120_000) return setMessage("Action expirée. Réessayez.");
    if (target === "/taco/nfc") {
      navigate("/taco", { replace: true, state: { scan: Number(when) } });
      return;
    }
    const meal = mealPath.exec(target);
    if (meal) {
      navigate("/taco", { replace: true });
      if (meal[2] !== "open") void houseRequest<{ message: string }>("taco/alert", "POST", { alertId: meal[1], action: meal[2] })
        .then(result => { setMessage(result.message); window.dispatchEvent(new Event("meals-refresh")); })
        .catch(e => setMessage(e.message));
    } else if (tagPath.test(target)) {
      navigate("/house", { replace: true });
      setMessage("Lecture de la puce…");
      void houseRequest<Scan>("tags/" + target.slice(5) + "/scan", "POST", {}).then(async scan => {
        if (scan.minutes) scan.messages.push(await startTimer(scan, setMessage).catch(() => "Minuteur indisponible sur cet appareil."));
        if (scan.page) currentNavigate.current(scan.page, { replace: true });
        setMessage([scan.name, ...scan.messages].join(" · "));
      }).catch(e => setMessage(e.message));
    }
  }, [authenticated, pathname, hash, key, navigate]);

  return { message, dismiss: () => setMessage("") };
}
