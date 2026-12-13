import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { useApp } from "../contexts/AppContext.tsx";
import {
  buildTacoReminders, buildNonoReminders, buildReminderPostReminders,
  cancelAllManagedReminders, cancelRetiredReminders, rescheduleReminders,
  isTacoManagedId, isNonoManagedId, isReminderPostManagedId,
} from "../utils/localNotifications.ts";

export const useReminderNotifications = (enabled: boolean, ready: boolean): void => {
  const { taco, nono, reminderPosts } = useApp();
  // Serialize device calls: an older schedule must finish before the newest one starts.
  const queue = useRef(Promise.resolve());
  const signature = JSON.stringify({ taco, nono, reminderPosts });
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let obsolete = false;
    queue.current = queue.current.catch(() => undefined).then(async () => {
      if (obsolete) return;
      if (!enabled) { await cancelAllManagedReminders(); return; }
      if (!ready) return;
      const snapshot = JSON.parse(signature);
      await cancelRetiredReminders();
      await rescheduleReminders(buildTacoReminders(snapshot.taco), isTacoManagedId);
      await rescheduleReminders(buildNonoReminders(snapshot.nono), isNonoManagedId);
      await rescheduleReminders(buildReminderPostReminders(snapshot.reminderPosts), isReminderPostManagedId);
    }).catch(() => undefined);
    return () => { obsolete = true; };
  }, [enabled, ready, signature]);
};
