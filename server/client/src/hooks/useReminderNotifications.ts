import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { canUserWrite, isUserAdmin } from "../utils/permissions.ts";
import { useApp } from "../contexts/AppContext.tsx";

export const useReminderNotifications = (enabled: boolean, ready: boolean): void => {
  const { taco, nono, reminderPosts, user } = useApp();
  // Serialize device calls: an older schedule must finish before the newest one starts.
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || (enabled && !ready)) return;
    let obsolete = false;
    queue.current = queue.current.catch(() => undefined).then(async () => {
      const {
        buildTacoReminders, buildNonoReminders, buildReminderPostReminders,
        cancelAllManagedReminders, cancelRetiredReminders, rescheduleReminders,
        isTacoManagedId, isNonoManagedId, isReminderPostManagedId,
      } = await import("../utils/localNotifications.ts");
      if (obsolete) return;
      if (!enabled) { await cancelAllManagedReminders(); return; }
      await cancelRetiredReminders();
      await rescheduleReminders(buildTacoReminders(taco), isTacoManagedId);
      await rescheduleReminders(buildNonoReminders(nono), isNonoManagedId);
      await rescheduleReminders(buildReminderPostReminders(reminderPosts.filter(task => !task.assignee), task =>
        canUserWrite(user) && (isUserAdmin(user) || task.user === user.id)), isReminderPostManagedId);
    }).catch(() => undefined);
    return () => { obsolete = true; };
  }, [enabled, ready, taco, nono, reminderPosts, user]);
};
