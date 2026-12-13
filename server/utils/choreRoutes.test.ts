import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import User from "../models/UserModel.js";
import ChoreBoard, { type Board } from "../models/ChoreBoard.js";
import type { AuthRequest } from "../middlewares/auth.js";
import { errorHandler } from "../middlewares/errorHandler.js";

test("the chores API pins one manager, filters accounts and guards writes across devices", async t => {
  process.env.DB_URI = "mongodb://localhost/test";
  process.env.SECRET = "unused-session-secret-for-isolated-tests";
  delete process.env.CHORES_ADMIN_ID;
  const { ChoresRoutes } = await import("../routes/ChoresRoutes.js");
  const owner = "a".repeat(24), child = "b".repeat(24), other = "c".repeat(24);
  const users = [owner, child, other].map(_id => ({ _id, name: _id[0], isAdmin: _id === owner }));
  let board: Board | null = null;
  const database = {
    findById: ChoreBoard.findById, create: ChoreBoard.create, update: ChoreBoard.findOneAndUpdate,
    users: User.find,
  };
  t.after(() => {
    ChoreBoard.findById = database.findById;
    ChoreBoard.create = database.create;
    ChoreBoard.findOneAndUpdate = database.update;
    User.find = database.users;
  });
  User.find = (() => ({ select: () => ({ sort: () => ({ lean: async () => users }) }) })) as any;
  ChoreBoard.findById = (() => ({ lean: async () => structuredClone(board) })) as any;
  ChoreBoard.create = (async (input: Board) => {
    const doc = new ChoreBoard(input);
    await doc.validate();
    board = doc.toObject();
  }) as any;
  ChoreBoard.findOneAndUpdate = (async (filter: { revision: number }, update: { $set: Partial<Board> }) => {
    if (!board || filter.revision !== board.revision) return null;
    board = { ...board, ...update.$set, revision: board.revision + 1 };
    return board;
  }) as any;
  const app = express();
  app.use(express.json());
  app.use((req: AuthRequest, _res, next) => {
    const user = users.find(account => account._id === req.headers.viewer);
    req.user = { ...user, accessLevel: req.headers.readonly ? "readonly" : "writable" } as any;
    next();
  });
  app.use("/api/chores", ChoresRoutes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.closeAllConnections(); server.close(); });
  await once(server, "listening");
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/chores`;
  type View = { manage: boolean; accounts?: unknown[]; days: number; chores: unknown[];
    period: { start: string; rows: {id:string; name:string; current:number[]}[] } };
  const read = async (viewer: string) => {
    const response = await fetch(url, { headers: { viewer } });
    assert.equal(response.status, 200);
    return (await response.json() as { data: View }).data;
  };
  const write = async (viewer: string, revision: number, plan: object, readonly = "") =>
    (await fetch(url, { method: "POST", headers: { viewer, readonly, "Content-Type": "application/json" },
      body: JSON.stringify({ revision, plan }) })).status;

  const initial = await read(owner);
  assert.equal(initial.days, 7);
  const plan = { start: initial.period.start, days: 3, members: [child, owner],
    chores: [{title: "Vaisselle", weight: 3}, { title: "Linge", weight: 1 }] };
  assert.equal(await write(child, 0, plan), 403);
  assert.equal(await write(owner, 0, { ...plan, members: ["f".repeat(24)] }), 400);
  assert.equal(await write(owner, 0, plan), 200);
  users[2].isAdmin = true;
  const second = await read(other);
  assert.equal(second.manage, false);
  assert.deepEqual(second.chores, plan.chores);
  assert.equal(second.accounts, undefined);
  const view = await read(child);
  assert.equal(view.accounts, undefined);
  assert.deepEqual(view.period.rows.map(r => r.id), plan.members);
  assert.deepEqual(view.period, second.period);
  assert.equal(await write(other, 1, plan), 403);
  assert.equal(await write(child, 1, plan, "yes"), 403);
  assert.equal(await write(child, 1, plan), 403);
  const obsolete = await fetch(url, { method: "POST", headers: { viewer: owner, "Content-Type": "application/json" },
    body: JSON.stringify({ revision: 1, change: { type: "check", done: true } }) });
  assert.equal(obsolete.status, 400);
  assert.deepEqual((await Promise.all([write(owner, 1, plan), write(owner, 1, plan)])).sort(), [200, 409]);
  assert.equal(await write(owner, 2, { ...plan, chores: [], members: [] }), 200);
  assert.deepEqual((await read(child)).chores, []);
  assert.equal(await write(other, 3, plan), 403);
});
