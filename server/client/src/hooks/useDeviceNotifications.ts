import { useState } from "react";

const keyFor = (id: string | null) => `device-notifications:${id || "guest"}`;

/** Push permission and the preference belong to this device, independently of emails. */
export const useDeviceNotifications = (userId: string | null) => {
  const [version, setVersion] = useState(0);
  const enabled = !!userId && localStorage.getItem(keyFor(userId)) === "true";
  const setEnabled = async (value: boolean): Promise<void> => {
    if (value) {
      const { requestNotificationPermission } = await import("../utils/localNotifications.ts");
      if (!await requestNotificationPermission()) {
        throw new Error("Autorise les notifications dans les réglages du téléphone pour les activer.");
      }
    }
    localStorage.setItem(keyFor(userId), String(value));
    window.dispatchEvent(new Event("device-notifications-changed"));
    setVersion(version + 1);
  };
  return { enabled, setEnabled };
};
