import { useState, useCallback, useEffect, useRef } from "react";
import { fetchWithAuth } from "../utils/authClient.ts";

export async function houseRequest<T>(path: string, method = "GET", data?: unknown): Promise<T> {
  const response = await fetchWithAuth("/api/" + path, {
    method, headers: data ? { "Content-Type": "application/json" } : {}, body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || "Opération indisponible, réessayez.");
  return result;
}

export function useHouseData<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    if (!path) return;
    const id = ++latest.current;
    try {
      const result = await houseRequest<T>(path);
      if (latest.current === id) { setData(result); setError(""); }
    } catch {
      if (latest.current === id) setError("Synchronisation indisponible. Actualisez avant de continuer.");
    }
  }, [path]);
  useEffect(() => {
    const update = () => { if (!document.hidden) void refresh(); };
    update();
    const timer = setInterval(update, 60_000);
    const event = path === "chores" ? "chores-refresh" : "house-refresh";
    window.addEventListener(event, update);
    document.addEventListener("visibilitychange", update);
    return () => {
      latest.current++;
      clearInterval(timer);
      window.removeEventListener(event, update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [refresh]);
  return { data, error, refresh };
}
