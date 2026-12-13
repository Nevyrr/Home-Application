import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import mongoose from "mongoose";
import cron from "node-cron";
import ReminderPost from "../models/ReminderPostModel.js";
import type { AuthRequest } from "../middlewares/auth.js";
import { asyncHandler, errorHandler } from "../middlewares/errorHandler.js";
import { validate, reminderActionSchema } from "./validation.js";

process.env.DB_URI ||= "mongodb://localhost/home-application-test";
process.env.SECRET ||= "test-secret-with-at-least-thirty-two-characters";

test("completing a routine is atomic, rejects stale versions and respects ownership", { timeout: 5000 }, async (t) => {
  const { requireWritable } = await import("../middlewares/access.js");
  const { actOnPost } = await import("../controllers/ReminderPostsController.js");
  // The controller registers its daily job; this isolated test never runs a mail job or a database.
  for (const task of cron.getTasks().values()) task.stop();
  const owner = new mongoose.Types.ObjectId();
  const id = new mongoose.Types.ObjectId();
  let record: any = { _id: id, user: owner, title: "Filtre", status: "todo", recurrence: "monthly", recurrenceDay: 31, dueDate: new Date("2090-01-31"), updatedAt: new Date("2026-12-01T10:00:00Z"), completionHistory: [] };
  const originalFind = ReminderPost.findById;
  const originalUpdate = ReminderPost.findOneAndUpdate;
  ReminderPost.findById = (async () => ({ ...record })) as any;
  ReminderPost.findOneAndUpdate = (async (filter: any, update: any) => {
    if (filter.updatedAt.getTime() !== record.updatedAt.getTime()) return null;
    record = { ...record, ...update.$set, updatedAt: new Date(record.updatedAt.getTime() + 1), completionHistory: [...record.completionHistory, ...(update.$push?.completionHistory.$each || [])] };
    return record;
  }) as any;
  t.after(() => { ReminderPost.findById = originalFind; ReminderPost.findOneAndUpdate = originalUpdate; });
  const app = express();
  app.use(express.json());
  app.use((req: AuthRequest, _res, next) => {
    req.user = { _id: req.headers["x-stranger"] ? new mongoose.Types.ObjectId() : owner, isAdmin: false, accessLevel: req.headers["x-readonly"] ? "readonly" : "writable" } as any;
    next();
  });
  app.patch("/:id/action", requireWritable, validate(reminderActionSchema), asyncHandler(actOnPost));
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.closeAllConnections(); server.close(); });
  await once(server, "listening");
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/${id}/action`;
  const act = (headers = {}, version = "2026-12-01T10:00:00.000Z") => fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify({ action: "complete", expectedUpdatedAt: version }) });
  assert.equal((await act({ "x-readonly": "true" })).status, 403);
  assert.equal((await act({ "x-stranger": "true" })).status, 403);
  const [first, duplicate] = await Promise.all([act(), act()]);
  assert.deepEqual([first.status, duplicate.status].sort(), [200, 409]);
  assert.equal(record.completionHistory.length, 1);
  assert.equal(record.status, "todo");
  assert.equal(record.dueDate.toISOString().slice(0, 10), "2090-02-28");
});
