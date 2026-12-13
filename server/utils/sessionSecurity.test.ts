import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createHash } from "node:crypto";
import express from "express";
import cron from "node-cron";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import User from "../models/UserModel.js";
import { parseApiRequest } from "../middlewares/requestLimits.js";
import { errorHandler } from "../middlewares/errorHandler.js";
import { passwordSchema } from "./validation.js";

test("new passwords enforce minimum length and bcrypt byte limit", () => {
  assert.equal(passwordSchema.safeParse("short").success, false);
  assert.equal(passwordSchema.safeParse("é".repeat(37)).success, false);
  assert.equal(passwordSchema.safeParse("a long test phrase").success, true);
});

test("device sessions rotate once, revoke independently and close on password reset", async t => {
  const db = await MongoMemoryServer.create();
  t.after(async () => { await mongoose.disconnect(); await db.stop(); });
  process.env.DB_URI = db.getUri();
  process.env.SECRET = "test-only-isolated-session-validation";
  process.env.REGISTRATION_CODE = "test-registration-code";
  process.env.DEFAULT_ADMIN_EMAILS = "reserved@example.org";
  await mongoose.connect(db.getUri());
  const { UsersRoutes } = await import("../routes/UsersRoutes.js");
  const { TacoRoutes } = await import("../routes/TacoRoutes.js");
  for (const job of cron.getTasks().values()) job.stop();
  const server = express().use(parseApiRequest).use("/users", UsersRoutes)
    .use("/taco", TacoRoutes).use(errorHandler).listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/users";
  const call = (path: string, body?: object, token?: string, method = body ? "POST" : "GET") =>
    fetch(base + path, { method, headers: {
      "Content-Type": "application/json", ...(token && { authorization: "Bearer " + token }),
    }, body: JSON.stringify(body) });
  const invalid = await fetch(base + "/login", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "private-test-value",
  });
  assert.equal(invalid.status, 400);
  assert.doesNotMatch(await invalid.text(), /private-test-value/);
  assert.equal((await call("/login", { value: "x".repeat(16_384) })).status, 413);
  const credentials = { email: "member@example.org", password: "a long test phrase" };
  const registration = { ...credentials, name: "Marie", registrationCode: process.env.REGISTRATION_CODE };
  assert.equal((await call("/", { ...registration, email: "reserved@example.org" })).status, 403);
  type Session = { id: string; token: string; refreshToken: string };
  const first = await (await call("/", registration)).json() as Session;
  assert.ok(first.token);
  const user = await User.findById(first.id).select("+sessions");
  assert.ok(user);
  assert.equal(user.sessions[0].digest, createHash("sha256").update(first.refreshToken).digest("hex"));
  user.accessLevel = "writable";
  await user.save();
  const second = await (await call("/login", credentials)).json() as Session;
  const verify = async (token: string) => (await call("/verify", undefined, token)).status;
  assert.equal(await verify(first.token), 200);
  assert.equal(await verify(second.token), 200);
  assert.equal(await verify(first.refreshToken), 401);
  await t.test("private images require a session and prohibit caching", async () => {
    const headers = { authorization: "Bearer " + second.token };
    const upload = (image: Blob) => {
      const body = new FormData();
      body.append("image", image, "document.png");
      return fetch(new URL("/taco/upload", base), { method: "POST", headers, body });
    };
    assert.equal((await upload(new Blob(["text"], { type: "image/png" }))).status, 400);
    const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
    const result = await upload(new Blob([pixel], { type: "image/png" }));
    assert.equal(result.status, 200);
    const { data } = await result.json() as { data: { filename: string } };
    const url = new URL("/taco/image/" + data.filename, base);
    assert.equal((await fetch(url)).status, 401);
    const image = await fetch(url, { headers });
    assert.equal(image.status, 200);
    assert.match(image.headers.get("cache-control")!, /no-store/);
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), pixel);
  });

  const renew = () => call("/refresh", { refreshToken: first.refreshToken });
  const results = await Promise.all([renew(), renew()]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 401]);
  const rotated = await results.find(r => r.ok)!.json() as Session;
  assert.notEqual(rotated.refreshToken, first.refreshToken);
  assert.equal((await call("/logout", {}, rotated.token)).status, 200);
  assert.equal(await verify(rotated.token), 401);
  assert.equal(await verify(first.token), 401);
  assert.equal(await verify(second.token), 200);
  const change = (body: object) => call("/" + user.id, body, second.token, "PUT");
  assert.equal((await change({ email: "other@example.org" })).status, 403);
  assert.equal((await change({ email: "reserved@example.org", currentPassword: credentials.password })).status, 403);
  await User.updateOne({ _id: user._id }, { $set: {
    passwordResetToken: createHash("sha256").update("test-reset").digest("hex"),
    passwordResetExpiresAt: new Date(Date.now() + 60_000),
  } });
  const reset = () => call("/reset-password", { token: "test-reset", password: "another long test phrase" });
  assert.deepEqual((await Promise.all([reset(), reset()])).map(r => r.status).sort(), [200, 400]);
  assert.equal(await verify(second.token), 401);
  assert.equal((await call("/refresh", { refreshToken: second.refreshToken })).status, 401);
  const updated = await (await call("/login", { ...credentials, password: "another long test phrase" })).json() as Session;
  const response = await call("/" + user.id, {
    email: "new@example.org", currentPassword: "another long test phrase",
  }, updated.token, "PUT");
  assert.equal(response.status, 200);
  assert.equal(await verify(updated.token), 401);
});
