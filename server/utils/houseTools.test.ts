import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import test from "node:test";
import express from "express";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import User from "../models/UserModel.js";
import ShoppingDay from "../models/ShoppingPostModel.js";
import { errorHandler } from "../middlewares/errorHandler.js";
import { Meal, mealClock } from "./cocoMeals.js";

test("outils de la maison", async t => {
  const db = await MongoMemoryServer.create();
  t.after(async () => { await mongoose.disconnect(); await db.stop(); });
  process.env.DB_URI = db.getUri();
  process.env.SECRET = randomUUID();
  // Choose a household where today's morning meal can be confirmed at test time.
  const zone = mealClock(new Date()).hour < 7 ? "Asia/Tokyo" : "Europe/Paris";
  process.env.REMINDER_TIME_ZONE = zone;
  await mongoose.connect(db.getUri());
  const { default: auth } = await import("../middlewares/auth.js");
  const { createAccessToken } = await import("./tokenUtils.js");
  const { TagRoutes } = await import("../routes/TagRoutes.js");
  const { CocoRoutes } = await import("../routes/CocoRoutes.js");
  const { Device, sendSnoozed } = await import("./cocoPush.js");
  const app = express().use(express.json()).use(CocoRoutes)
    .use("/tags", auth, TagRoutes).use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const root = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const [admin, member, viewer] = await Promise.all(["Admin", "Marie", "Lou"].map((name, i) => User.create({
    name, email: name + "@example.org", password: "unused", accessLevel: i === 2 ? "readonly" : "writable",
    isAdmin: i === 0, sessions: [{ sid: name, digest: "test" }],
  })));
  const call = (path: string, user = member, body?: unknown, method = body ? "POST" : "GET") =>
    fetch(root + path, { method, headers: { authorization: "Bearer " + createAccessToken(user.id, user.name),
      "Content-Type": "application/json" }, body: JSON.stringify(body) });

  await t.test("puces modifiables, restrictions et réservation atomique du scan", async () => {
    const list = await ShoppingDay.create({ name: "Maison", shoppingList: [] });
    const data = { name: "Cuisine", enabled: true, meal: false, product: "Lait", list: list.id, members: [member.id],
      start: 0, end: 24, cooldown: 30, minutes: 5, page: "/shopping" };
    assert.equal((await call("/tags", member, data)).status, 403);
    assert.equal((await call("/tags", admin, { ...data, page: "https://example.org" })).status, 400);
    assert.equal((await call("/tags", admin, { ...data, page: "/fridge/in" })).status, 400);
    const created = await call("/tags", admin, data);
    assert.equal(created.status, 201);
    const id = (await created.json() as { _id: string })._id;
    const path = "/tags/" + id;
    await mongoose.model("HouseholdTag").updateOne({ _id: id }, { $set: { "config.page": "/fridge/in" } });
    const run = (user = member) => call(path + "/scan", user, {});
    assert.equal((await run(admin)).status, 403);
    assert.equal((await run(viewer)).status, 403);
    const results = await Promise.all([run(), run(), run()]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409, 409]);
    assert.equal((await results.find(result => result.ok)!.json() as { page: string }).page, "/house");
    assert.equal((await ShoppingDay.findById(list.id))?.shoppingList.length, 1);
    assert.equal((await call(path, admin, { ...data, enabled: false }, "PUT")).status, 200);
    assert.equal((await run()).status, 404);
    assert.equal((await call(path, admin, undefined, "DELETE")).status, 204);
    assert.equal((await run()).status, 404);
  });

  await t.test("un rappel différé par appareil et suppression après confirmation", async () => {
    const now = new Date();
    const day = mealClock(now, zone).day;
    const alertId = randomUUID();
    await Meal.create({ _id: day + ":morning", alertId, alertedAt: now });
    await Device.create({ _id: "mobile", userId: member._id, sid: member.name });
    const later = { action: "later", alertId };
    assert.equal((await call("/taco/alert", viewer, later)).status, 403);
    assert.equal((await call("/taco/alert", member, { ...later, alertId: randomUUID() })).status, 409);
    assert.equal((await call("/taco/alert", member, later)).status, 200);
    const received: string[] = [];
    const deliver = async (tokens: string[]) => { received.push(...tokens); return { failureCount: 0, responses: [{}] }; };
    await sendSnoozed(now, zone, deliver);
    assert.deepEqual(received, []);
    const due = async () => {
      await Device.updateOne({}, { $set: { remindAt: now } });
      await Promise.all([1, 2].map(() => sendSnoozed(now, zone, deliver)));
    };
    await due();
    assert.deepEqual(received, ["mobile"]);
    await call("/taco/alert", member, later);
    const fed = await call("/taco/alert", member, { action: "fed", alertId });
    assert.equal(fed.status, 200);
    assert.ok((await Meal.findOne({ alertId }))?.givenAt);
    const duplicate = await call("/taco/alert", member, { action: "fed", alertId });
    assert.deepEqual(await duplicate.json(), { message: "Repas déjà donné." });
    await due();
    assert.deepEqual(received, ["mobile"]);
  });
  await t.test("NFC enregistre les soins à la date du foyer", async () => {
    const { default: Taco } = await import("../models/TacoModel.js");
    for (const action of ["antipuce", "vermifuge"]) {
      const tag = await (await call("/tags", admin, { action })).json() as { _id: string };
      assert.equal((await call("/tags/" + tag._id + "/scan", member, {})).status, 200);
    }
    const date = mealClock(new Date(), zone).day.split("-").reverse().join("/");
    const coco = await Taco.findOne();
    assert.equal(coco?.antiPuceDate, date);
    assert.equal(coco?.vermifugeDate, date);
  });

  await t.test("push unique par échéance et destinataire", async () => {
    const { sendDueTasks } = await import("./taskPush.js");
    const { default: Task } = await import("../models/ReminderPostModel.js");
    const now = new Date("2026-03-19T10:00:00Z");
    await Device.create({ _id: "other", userId: admin._id, sid: admin.name });
    for (const status of ["todo", "done"] as const) await Task.create({
      title: "Test", user: admin._id, username: admin.name, assignee: member._id, status, dueDate: "2026-03-19",
    });
    const sent: string[] = [];
    const run = () => sendDueTasks(now, "UTC", async tokens => {
      sent.push(...tokens);
      return { successCount: 1, failureCount: 0, responses: [{ success: true }] };
    });
    await Promise.all([run(), run()]);
    await run();
    assert.deepEqual(sent, ["mobile"]);
  });

});
