import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import express from "express";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import User from "../models/UserModel.js";
import { checkMeals, confirmMeal, mealClock, todayMeals } from "./cocoMeals.js";

const zone = "Europe/Paris";
const at = (time: string) => new Date("2026-07-14T" + time + ":00+02:00");

test("créneaux semi-ouverts en heure familiale, été et hiver", () => {
  for (const [time, slot] of Object.entries({
    "05:59": undefined, "06:00": "morning", "11:59": "morning", "12:00": undefined,
    "17:59": undefined, "18:00": "evening", "21:59": "evening", "22:00": undefined,
  })) assert.equal(mealClock(at(time)).active, slot);
  assert.equal(mealClock(new Date("2026-12-01T05:00Z")).active, "morning");
  assert.equal(mealClock(at("06:00"), "UTC").active, undefined);
});

test("Coco : droits, concurrence, changement de jour et rappels persistants", async t => {
  const db = await MongoMemoryServer.create();
  t.after(async () => { await mongoose.disconnect(); await db.stop(); });
  process.env.DB_URI = db.getUri();
  process.env.SECRET = "test-only-isolated-coco-session-secret";
  await mongoose.connect(db.getUri());
  const { CocoRoutes } = await import("../routes/CocoRoutes.js");
  const { createAccessToken } = await import("./tokenUtils.js");
  const { errorHandler } = await import("../middlewares/errorHandler.js");
  const app = express().use(express.json()).use("/api", CocoRoutes).use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const url = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/api/taco/meals";
  const guest = await User.create({ email: "guest@example.org", name: "Test", password: "unused", sessions: [{ sid: "test", digest: "unused" }] });
  const post = () => fetch(url, { method: "POST", headers: {
    authorization: "Bearer " + createAccessToken(guest.id, "test"), "Content-Type": "application/json",
  }, body: JSON.stringify({ slot: "nfc" }) });
  assert.equal((await fetch(url)).status, 401);
  assert.equal((await post()).status, 403);
  const { Device, sendMealAlert } = await import("./cocoPush.js");
  const parent = await User.create({ email: "parent@example.org", name: "Marie", password: "unused", sessions: [{ sid: "parent", digest: "unused" }], accessLevel: "writable" });
  await Device.create([
    { _id: "phone", userId: guest._id, sid: "test" }, { _id: "tablet", userId: parent._id, sid: "parent" },
    { _id: "signed-out", userId: guest._id, sid: "old" },
    { _id: "removed", sid: "removed", userId: new mongoose.Types.ObjectId() },
  ]);
  const received: string[] = [];
  await sendMealAlert("test", "alert", async tokens => {
    received.push(...tokens);
    return { failureCount: 0, responses: tokens.map(() => ({})) };
  });
  assert.deepEqual(received.sort(), ["phone", "tablet"]);
  const user = { _id: "a", name: "Marie Dupont" };
  const morning = at("08:00");
  const day = mealClock(morning).day;
  assert.equal(await confirmMeal("nfc", user, at("12:00"), zone), "outside");
  assert.equal(await confirmMeal("evening", user, morning, zone, day), "early");
  assert.equal(await confirmMeal("morning", user, morning, zone, "yesterday"), "stale");
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) =>
    confirmMeal(i % 2 ? "nfc" : "morning", { ...user, _id: i }, morning, zone, day)));
  assert.equal(results.filter(value => value === "saved").length, 1);
  assert.equal(results.filter(value => value === "already").length, 19);
  const snapshot = await todayMeals(morning, zone);
  assert.equal(snapshot.meals[0].name, "Marie");
  assert.equal(snapshot.meals[0].time, "08:00");
  const sent: string[] = [];
  const run = (now: Date) => checkMeals(now, zone, async message => { sent.push(message); });
  await run(at("12:00"));
  assert.equal(sent.length, 0);
  await Promise.all([run(at("22:00")), run(at("22:00"))]);
  await mongoose.disconnect();
  await mongoose.connect(db.getUri());
  await run(at("22:10"));
  assert.equal(sent.length, 1);
  assert.match(sent[0], /soir/);
  assert.equal(await confirmMeal("evening", user, at("22:15"), zone, day), "saved");
  const tomorrow = new Date("2026-07-14T22:00Z");
  assert.ok((await todayMeals(tomorrow, zone)).meals.every(meal => !meal.time));
  await run(new Date("2026-07-15T10:00Z"));
  assert.match(sent[1], /matin/);
  assert.equal(await confirmMeal("nfc", user, new Date("2026-07-15T16:00Z"), zone), "saved");
  assert.equal((await todayMeals(morning, zone)).meals[1].time, "22:15");
});
