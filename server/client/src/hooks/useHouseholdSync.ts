import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useApp } from "../contexts/AppContext.tsx";
import { getPosts as getShopping } from "../controllers/ShoppingPostsController.ts";
import { getPosts as getTasks } from "../controllers/ReminderPostsController.ts";
import { getTacoData } from "../controllers/TacoController.ts";
import { getNonoData } from "../controllers/NonoController.ts";
import { fetchWithAuth } from "../utils/authClient.ts";

const RESOURCES = ["shopping-posts", "reminder-posts", "taco", "nono"] as const;
type Resource = typeof RESOURCES[number];

type Snapshot = { userId: string; loaded: ReadonlySet<Resource> };
export const useHouseholdSnapshot = () => useOutletContext<ReturnType<typeof useHouseholdSync>>();

export const useHouseholdSync = () => {
  const { user, setShoppingItems, setReminderPosts, setTaco, setNono } = useApp();
  const [status, setStatus] = useState<"connecting" | "live" | "offline">("connecting");
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const loadedResources = snapshot?.userId === user.id ? snapshot?.loaded : undefined;
  useEffect(() => {
    setSnapshot(undefined);
    const userId = user.id;
    if (!userId) return;
    let disposed = false;
    let connected = false;
    let controller: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    let loading = false;
    let retryDelay = 2_000;
    const pending = new Set<Resource>();
    const loaded = new Set<Resource>();
    const failed = new Set<Resource>();
    const isVisible = () => document.visibilityState !== "hidden";
    const keepIfEqual = <T,>(previous: T, next: T): T => JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
    const loaders: Record<Resource, () => Promise<() => void>> = {
      "shopping-posts": async () => { const { posts } = await getShopping(); return () => setShoppingItems((previous) => keepIfEqual(previous, posts)); },
      "reminder-posts": async () => { const { posts } = await getTasks(); return () => setReminderPosts((previous) => keepIfEqual(previous, posts)); },
      taco: async () => { const value = await getTacoData(); return () => setTaco((previous) => keepIfEqual(previous, value)); },
      nono: async () => { const value = await getNonoData(); return () => setNono((previous) => keepIfEqual(previous, value)); },
    };
    const refresh = async (resources: readonly Resource[]) => {
      resources.forEach((resource) => pending.add(resource));
      if (loading) return;
      loading = true;
      do {
        const batch = [...pending];
        pending.clear();
        const results = await Promise.allSettled(batch.map((resource) => loaders[resource]()));
        if (disposed) break;
        results.forEach((result, index) => {
          const resource = batch[index];
          if (result.status === "fulfilled") {
            // A newer event arrived during this read: wait for the next snapshot.
            if (pending.has(resource)) return;
            result.value();
            loaded.add(resource);
            failed.delete(resource);
          } else failed.add(resource);
        });
        setSnapshot({ userId, loaded: new Set(loaded) });
        setStatus(connected && failed.size === 0 ? "live" : "offline");
      } while (pending.size && !disposed);
      loading = false;
      clearTimeout(refreshTimer);
      if (!disposed && failed.size) refreshTimer = setTimeout(() => { if (isVisible()) void refresh([...failed]); }, 15_000);
    };
    const connect = async () => {
      if (disposed || !isVisible()) return;
      controller = new AbortController();
      const current = controller;
      setStatus("connecting");
      // Some proxies buffer streams. Keep the overview available over ordinary HTTP.
      clearTimeout(fallback);
      fallback = setTimeout(() => {
        if (!disposed && isVisible()) current.abort();
      }, 2_000);
      try {
        const response = await fetchWithAuth("/api/household/events", { signal: current.signal, headers: { Accept: "text/event-stream" } });
        if (disposed || current.signal.aborted) return;
        if (!response.ok || !response.body) throw new Error("Synchronisation indisponible");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!disposed && !current.signal.aborted) {
          const { value, done } = await reader.read();
          if (done || disposed || current.signal.aborted) break;
          buffer += decoder.decode(value, { stream: true });
          let boundary: number;
          while ((boundary = buffer.indexOf("\n\n")) !== -1) {
            const event = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            if (!event.startsWith("data:")) continue;
            const message = JSON.parse(event.slice(5));
            if (message.type === "ready" || (message.type === "changed" && message.resource === "chores")) {
              window.dispatchEvent(new Event("chores-refresh"));
            }
            if (message.type === "ready" || ["tags", "vouchers"].includes(message.resource)) {
              window.dispatchEvent(new Event("house-refresh"));
            }
            if (message.resource === "tags") void refresh(["shopping-posts", "taco"]);
            if (message.type === "ready" || message.resource === "taco" || message.resource === "tags") {
              window.dispatchEvent(new Event("meals-refresh"));
            }
            if (message.type === "ready") {
              clearTimeout(fallback);
              connected = true;
              retryDelay = 2_000;
              void refresh(RESOURCES);
            } else if (message.type === "changed" && RESOURCES.includes(message.resource)) void refresh([message.resource]);
          }
        }
      } catch {
        // Keep the last snapshot on screen; reconnect reloads every shared module.
      } finally {
        if (!disposed && controller === current) {
          clearTimeout(fallback);
          if (!connected && !loading && isVisible()) void refresh(RESOURCES);
          connected = false;
          setStatus("offline");
          if (isVisible()) {
            retry = setTimeout(() => { void connect(); }, retryDelay);
            retryDelay = Math.min(retryDelay * 2, 30_000);
          }
        }
      }
    };
    const resume = () => {
      clearTimeout(retry);
      clearTimeout(fallback);
      controller?.abort();
      controller = undefined;
      connected = false;
      if (isVisible()) void connect();
    };
    void connect();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      disposed = true; controller?.abort(); clearTimeout(fallback); clearTimeout(retry); clearTimeout(refreshTimer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [user.id, setShoppingItems, setReminderPosts, setTaco, setNono]);
  return {
    status,
    loading: !loadedResources,
    ready: loadedResources?.size === RESOURCES.length,
    tasksReady: !!loadedResources?.has("reminder-posts"),
    shoppingReady: !!loadedResources?.has("shopping-posts"),
    careReady: !!loadedResources?.has("taco") && loadedResources.has("nono"),
  };
};
