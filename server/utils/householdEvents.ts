import type { Request, Response, NextFunction } from "express";

const clients = new Set<Response>();

// The current application is a single shared household. No personal payload goes over this stream.
export const householdEvents = (_req: Request, res: Response): void => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "Connection": "keep-alive", "X-Accel-Buffering": "no" });
  res.flushHeaders();
  clients.add(res);
  res.write('data: {"type":"ready"}\n\n');
  const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 25_000);
  // Reconnect periodically to revalidate the session and access rights.
  const renewal = setTimeout(() => res.end(), 5 * 60_000);
  res.on("close", () => { clients.delete(res); clearInterval(heartbeat); clearTimeout(renewal); });
};

export const announceHouseholdChanges = (req: Request, res: Response, next: NextFunction): void => {
  const resource = /^\/api\/(shopping-posts|reminder-posts|taco|nono)(\/|$)/.exec(req.path)?.[1];
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && resource) {
    res.on("finish", () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        for (const client of clients) {
          if (!client.writableEnded && !client.destroyed) client.write(`data: ${JSON.stringify({ type: "changed", resource })}\n\n`);
        }
      }
    });
  }
  next();
};
