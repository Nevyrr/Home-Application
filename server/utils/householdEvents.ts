import type { AuthRequest } from "../middlewares/auth.js";
import type { Request, Response, NextFunction } from "express";

const clients = new Map<Response, boolean>();
let draining = false;

export function closeHouseholdStreams(): void {
  draining = true;
  for (const client of clients.keys()) client.end();
}

// The current application is a single shared household. No personal payload goes over this stream.
const streamsByUser = new Map<string, number>();
export const householdEvents = (req: AuthRequest, res: Response): void => {
  if (draining) {
    res.status(503).end();
    return;
  }
  const key = req.user?._id.toString() ?? req.ip ?? "unknown";
  const count = streamsByUser.get(key) ?? 0;
  if (clients.size >= 100 || count >= 8) {
    res.status(429).end();
    return;
  }
  streamsByUser.set(key, count + 1);
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "private, no-store, no-transform", "Connection": "keep-alive", "X-Accel-Buffering": "no" });
  res.flushHeaders();
  clients.set(res, !!req.user?.isAdmin);
  res.write('data: {"type":"ready"}\n\n');
  const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 25_000);
  // Reconnect periodically to revalidate the session and access rights.
  const renewal = setTimeout(() => res.end(), 5 * 60_000);
  res.once("close", () => {
    clients.delete(res);
    clearInterval(heartbeat);
    clearTimeout(renewal);
    const remaining = (streamsByUser.get(key) ?? 1) - 1;
    if (remaining) streamsByUser.set(key, remaining);
    else streamsByUser.delete(key);
  });
};

export const announceHouseholdChanges = (req: Request, res: Response, next: NextFunction): void => {
  const resource = /^\/api\/(shopping-posts|reminder-posts|taco|nono|chores|vouchers|tags)(\/|$)/.exec(req.path)?.[1];
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && resource) {
    res.on("finish", () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        for (const [client, admin] of clients) {
          if (resource === "vouchers" && !admin) continue;
          if (client.writableNeedDrain) client.destroy();
          else if (!client.writableEnded && !client.destroyed) client.write(`data: ${JSON.stringify({ type: "changed", resource })}\n\n`);
        }
      }
    });
  }
  next();
};
