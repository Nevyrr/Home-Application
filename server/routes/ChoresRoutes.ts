import express from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import type { AuthRequest } from "../middlewares/auth.js";
import { asyncHandler, createError } from "../middlewares/errorHandler.js";
import ChoreBoard from "../models/ChoreBoard.js";
import User from "../models/UserModel.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { allocation, managerId, planSchema, readPlan } from "../utils/chores.js";
import { householdDay } from "../utils/taskRecurrence.js";
import { validate } from "../utils/validation.js";

const update = z.object({ revision: z.number().int().nonnegative(), plan: planSchema });
const conflict = () => createError("Le planning a changé. Rouvre l’éditeur pour le mettre à jour.", 409);

async function snapshot(req: AuthRequest) {
  if (!req.user) throw createError("Connexion requise", 401);
  const viewer = String(req.user._id);
  const [board, users] = await Promise.all([
    ChoreBoard.findById("household").lean(),
    User.find({}).select("_id name isAdmin").sort({ name: 1 }).lean(),
  ]);
  const accounts = users.map(user => ({ id: String(user._id), name: user.name }));
  const names = new Map(accounts.map(person => [person.id, person.name]));
  const owner = managerId(users.filter(user => user.isAdmin).map(user => String(user._id)),
    board?.manager, env.CHORES_ADMIN_ID);
  const manage = !!req.user.isAdmin && viewer === owner;
  const today = householdDay(new Date(), env.REMINDER_TIME_ZONE).toISOString().slice(0, 10);
  return { board, accounts, names, owner, manage, today };
}

export const ChoresRoutes = express.Router();

ChoresRoutes.get("/", asyncHandler(async (req: AuthRequest, res) => {
  const { board, accounts, names, owner, manage, today } = await snapshot(req);
  const plan = readPlan(board, today);
  const members = plan.members.filter(id => names.has(id));
  const period = allocation({ ...plan, members }, today);
  const rows = period.rows.map(row => ({ ...row, name: names.get(row.id) }));
  res.set("Cache-Control", "private, no-store");
  res.json({ success: true, data: {
    manage, revision: board?.revision ?? 0, needsOwner: !owner && !!req.user?.isAdmin,
    chores: plan.chores, days: plan.days, period: { ...period, rows },
    ...(manage && { accounts, members, start: plan.start, missing: members.length !== plan.members.length }),
  } });
}));

ChoresRoutes.post("/", validate(update), asyncHandler(async (req: AuthRequest, res) => {
  const { revision, plan } = req.body as z.infer<typeof update>;
  const { board, names, owner, manage } = await snapshot(req);
  if (!manage || !owner) throw createError("Gestion réservée au responsable.", 403);
  if (revision !== (board?.revision ?? 0)) throw conflict();
  if (plan.members.some(id => !names.has(id))) throw createError("Un compte n’existe plus.", 400);
  const fields = { ...plan, manager: owner };
  if (!board) {
    try {
      await ChoreBoard.create({ _id: "household", ...fields, revision: 1 });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw conflict();
      throw error;
    }
  } else {
    const saved = await ChoreBoard.findOneAndUpdate({ _id: board._id, revision },
      { $set: fields, $inc: { revision: 1 } });
    if (!saved) throw conflict();
  }
  sendSuccess(res, { revision: revision + 1 });
}));
