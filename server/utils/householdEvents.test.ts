import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import { householdEvents, announceHouseholdChanges } from "./householdEvents.js";

test("two connected devices receive successful household changes without private payloads", { timeout: 5000 }, async (t) => {
  const app = express();
  app.get("/events", householdEvents);
  app.use(announceHouseholdChanges);
  app.patch("/api/shopping-posts/item/check", (_req, res) => res.json({ checked: true, privateNote: "never broadcast this" }));
  app.patch("/api/vouchers/item", (_req, res) => res.status(200).end());
  app.patch("/api/reminder-posts/failure", (_req, res) => res.status(403).end());
  const server = app.listen(0, "127.0.0.1");
  const abort = new AbortController();
  t.after(() => {
    abort.abort();
    server.closeAllConnections();
    server.close();
  });
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const devices = await Promise.all([1, 2].map(async () => {
    const response = await fetch(`${base}/events`, { signal: abort.signal });
    assert.match(response.headers.get("content-type")!, /text\/event-stream/);
    const reader = response.body!.getReader();
    assert.match(new TextDecoder().decode((await reader.read()).value), /"type":"ready"/);
    return reader;
  }));
  await fetch(`${base}/api/vouchers/item`, { method: "PATCH" });
  await fetch(`${base}/api/reminder-posts/failure`, { method: "PATCH" });
  await fetch(`${base}/api/shopping-posts/item/check`, { method: "PATCH" });
  for (const device of devices) {
    const data = new TextDecoder().decode((await device.read()).value);
    assert.equal(data, 'data: {"type":"changed","resource":"shopping-posts"}\n\n');
    await device.cancel();
  }
});
