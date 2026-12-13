import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import test from "node:test";
import express from "express";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import User from "../models/UserModel.js";
import Voucher from "../models/Voucher.js";
import { errorHandler } from "../middlewares/errorHandler.js";
import { householdDay } from "./taskRecurrence.js";
import { shoppingPostSchema, reminderPostSchema } from "./validation.js";

test("tasks and groceries share the persisted priority values", () => {
  for (const schema of [shoppingPostSchema, reminderPostSchema]) {
    for (const level of [0, 1, 2, 3]) assert.equal(schema.shape.priorityColor.parse(level), level);
    for (const level of [-1, 4, "3", "Urgent"]) assert.equal(schema.shape.priorityColor.safeParse(level).success, false);
  }
});

test("voucher privacy, lifecycle and creator-only delivery", async t => {
  const db = await MongoMemoryServer.create();
  t.after(async () => { await mongoose.disconnect(); await db.stop(); });
  process.env.DB_URI = db.getUri();
  process.env.SECRET = randomUUID();
  const zone = "Europe/Paris";
  process.env.REMINDER_TIME_ZONE = zone;
  await mongoose.connect(db.getUri());
  const { default: auth } = await import("../middlewares/auth.js");
  const { createAccessToken } = await import("./tokenUtils.js");
  const { VoucherRoutes } = await import("../routes/VoucherRoutes.js");
  const { Device } = await import("./cocoPush.js");
  const { sendVoucherReminders } = await import("./voucherReminders.js");
  const app = express().use(express.json()).use("/vouchers", auth, VoucherRoutes).use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const root = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const [admin, member, viewer] = await Promise.all(["Admin", "Marie", "Lou"].map((name, i) => User.create({
    name, email: name + "@example.org", password: "unused", accessLevel: i === 2 ? "readonly" : "writable",
    isAdmin: i === 0, sessions: [{ sid: name, digest: "test" }],
  })));
  const call = (path: string, user = admin, body?: unknown, method = body ? "POST" : "GET") =>
    fetch(root + path, { method, headers: { authorization: "Bearer " + createAccessToken(user.id, user.name),
      "Content-Type": "application/json" }, body: JSON.stringify(body) });

  const today = householdDay(new Date(), zone);
  const day = (offset: number) => new Date(+today + offset * 86400000).toISOString().slice(0, 10);
  const fields = { code: "secret123", store: "Test", expiry: day(10), cents: 5025, notes: "private" };
  assert.equal((await call("/vouchers", viewer, fields)).status, 403);
  for (const invalid of [{ store: " " }, { site: "javascript:alert(1)" }, { site: "ftp://example.org" }, { cents: -100 }, { cents: 1.5 }, { code: "x".repeat(301) }, { expiry: "2026-02-29" }]) {
    assert.equal((await call("/vouchers", admin, { ...fields, ...invalid })).status, 400);
  }
  assert.equal((await call("/vouchers", admin, { ...fields, creator: member.id })).status, 201);
  const list = await (await call("/vouchers")).json() as { items: { _id: string; __v: number }[] };
  assert.doesNotMatch(JSON.stringify(list), /secret123|private|creator/);
  assert.equal(list.items[0].__v, 0);
  const path = "/vouchers/" + list.items[0]._id;
  const details = await call(path);
  assert.equal(details.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await details.json(), { code: fields.code, notes: fields.notes, __v: 0, _id: list.items[0]._id });
  for (const user of [viewer, member]) {
    for (const url of ["/vouchers", "/vouchers/urgent", path]) {
      const result = await call(url, user);
      assert.equal(result.status, 403);
      assert.doesNotMatch(await result.text(), /secret123|private|5025|Test/);
    }
    assert.equal((await call("/vouchers", user, fields)).status, 403);
    assert.equal((await call(path, user, { ...fields, revision: 0 }, "PATCH")).status, 403);
    assert.equal((await call(path, user, { used: true, revision: 0 }, "PATCH")).status, 403);
    assert.equal((await call(path, user, { revision: 0 }, "DELETE")).status, 403);
  }
  const urgent = await (await call("/vouchers/urgent")).text();
  assert.match(urgent, /5025/);
  assert.doesNotMatch(urgent, /secret123|private|creator/);
  await Device.create({ _id: "device", userId: admin._id, sid: admin.name });
  const emails: string[] = [], pushes: string[] = [];
  let fail = true;
  const run = (offset: number) => sendVoucherReminders(new Date(day(offset) + "T10:00:00Z"), zone, {
    email: async (recipient, subject, body) => {
      if (fail) { fail = false; throw new Error("offline"); }
      emails.push(recipient + subject + body);
    },
    push: async (tokens, data) => {
      pushes.push(tokens.join() + JSON.stringify(data));
      return { responses: [{ success: true }], failureCount: 0, successCount: 1 };
    },
  });
  await run(-1);
  assert.equal(pushes.length, 0);
  assert.equal(fail, true);
  await run(0);
  assert.equal(fail, false);
  assert.equal(pushes.length, 1);
  assert.match(pushes[0], /device.*voucherKey/);
  assert.equal(emails.length, 0);
  await Promise.all([run(0), run(0)]);
  assert.equal(pushes.length, 1);
  assert.equal(emails.length, 1);
  assert.ok(emails[0].startsWith(admin.email));
  assert.doesNotMatch(emails.join() + pushes.join(), /secret123|private|Test|5025|\d{4}-\d{2}-\d{2}/);
  assert.equal((await call(path, admin, { ...fields, site: "boutique.example.org/bon", expiry: day(9), revision: 0 }, "PATCH")).status, 200);
  assert.match(await (await call("/vouchers")).text(), /https:\/\/boutique\.example\.org\/bon/);
  assert.doesNotMatch(await (await call("/vouchers/urgent")).text(), /boutique/);
  assert.equal((await call(path, admin, { revision: 0, used: true }, "PATCH")).status, 409);
  assert.equal((await call(path, admin, { revision: 1, used: true }, "PATCH")).status, 200);
  assert.doesNotMatch(await (await call("/vouchers/urgent")).text(), /5025/);
  await run(0);
  assert.equal(emails.length, 1);
  assert.equal((await call(path, admin, { revision: 2, used: false }, "PATCH")).status, 200);
  await run(10);
  assert.equal(emails.length, 1);
  await run(0);
  assert.equal(emails.length, 2);
  assert.ok(emails[1].startsWith(admin.email));
  assert.equal((await call(path, admin, { ...fields, site: "", code: "  ", revision: 3 }, "PATCH")).status, 200);
  assert.doesNotMatch(await (await call("/vouchers")).text(), /boutique/);
  assert.equal((await (await call(path)).json() as { code: string }).code, "");
  assert.equal((await call(path, admin, { revision: 4 }, "DELETE")).status, 200);
  assert.equal(await Voucher.countDocuments(), 0);
  for (const code of [undefined, ""]) {
    assert.equal((await call("/vouchers", admin, { ...fields, code })).status, 201);
  }
  assert.equal(await Voucher.countDocuments({ code: "" }), 2);
  await User.updateOne({ _id: admin.id }, { $set: { isAdmin: false } });
  assert.equal((await call("/vouchers", admin)).status, 403);
  await run(0);
  assert.equal(emails.length, 2);
  assert.equal(pushes.length, 2);
});
