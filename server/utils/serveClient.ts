import express, { type Express } from "express";
import path from "node:path";
import { sendError } from "./apiResponse.js";

export function serveClient(app: Express, clientDistPath: string): void {
  // Unknown API URLs must remain JSON errors, never the SPA's HTML page.
  app.use("/api", (_req, res) => {
    sendError(res, "Route API introuvable", 404);
  });
  app.use(express.static(clientDistPath, {
    setHeaders(res, file) {
      const versioned = path.dirname(file) === path.join(clientDistPath, "assets")
        && /-[\w-]{8,}\.[\w.]+$/.test(path.basename(file));
      res.setHeader("Cache-Control", versioned ? "public, max-age=31536000, immutable" : "no-cache");
    },
  }));
  app.use("/assets", (_req, res) => {
    res.status(404).set("Cache-Control", "no-store").end();
  });
  // Express 5 requires a named wildcard; braces include the root path too.
  app.get("/{*path}", (_req, res) => {
    res.set("Cache-Control", "no-cache").sendFile(path.join(clientDistPath, "index.html"));
  });
}
