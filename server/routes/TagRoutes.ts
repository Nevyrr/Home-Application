import express from "express";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireAdmin, requireWritable } from "../middlewares/access.js";
import type { AuthRequest } from "../middlewares/auth.js";
import { createError } from "../middlewares/errorHandler.js";
import ShoppingDay, { sharedListId } from "../models/ShoppingPostModel.js";
import { updateTacoField } from "../utils/tacoField.js";
import { confirmMeal, mealClock } from "../utils/cocoMeals.js";
import { env } from "../config/env.js";

const actions = { meal: "Repas Taco", antipuce: "Anti-puce", vermifuge: "Vermifuge" };
const actionSchema = z.enum(["meal", "antipuce", "vermifuge"]);
const objectId = z.string().regex(/^[a-f0-9]{24}$/);
const config = z.object({
  name: z.string().trim().min(1).max(60), enabled: z.boolean(),
  members: z.array(objectId).max(50),
  start: z.number().int().min(0).max(23), end: z.number().int().min(1).max(24),
  cooldown: z.number().int().min(5).max(86400),
  action: actionSchema.optional(), meal: z.boolean(), product: z.string().trim().max(80),
  minutes: z.number().int().min(0).max(1440),
  page: z.enum(["", "/tablet", "/house", "/shopping", "/reminders", "/taco", "/children"]),
}).refine(data => data.start < data.end && (data.action || data.meal || data.product || data.page || data.minutes), "Vérifiez les horaires et les actions de la puce.");
const Tag = mongoose.model("HouseholdTag", new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  config: { type: mongoose.Schema.Types.Mixed, required: true },
  revision: { type: Number, default: 0 },
  lastScan: Date, history: [{ _id: false, at: Date, by: String }],
}));

// Keep other actions on existing tags when their old scanner destination is retired.
function currentConfig(data: typeof Tag.prototype.config) {
  return data.page === "/fridge/in" || data.page === "/fridge/out" ? { ...data, page: "/house" } : data;
}

export const TagRoutes = express.Router();
TagRoutes.get("/", requireAdmin, async (_req, res) => {
  const tags = await Tag.find().sort({ lastScan: -1 }).lean();
  res.json({ tags: tags.map(tag => ({ ...tag, config: currentConfig(tag.config) })) });
});
TagRoutes.post("/", requireAdmin, async (req, res) => {
  if (req.body.action !== undefined) {
    const action = actionSchema.parse(req.body.action);
    const settings = { action, name: actions[action], enabled: true, members: [], start: 0, end: 24,
      cooldown: 30, meal: action === "meal", product: "", minutes: 0, page: "/taco" };
    const tag = await Tag.create({ config: settings });
    res.status(201).json(tag);
    return;
  }
  // Accept older installations while their NFC settings are being upgraded.
  const tag = await Tag.create({ config: config.parse(req.body) });
  res.status(201).json(tag);
});
TagRoutes.put("/:id", requireAdmin, async (req, res) => {
  const tag = await Tag.findByIdAndUpdate(z.uuid().parse(req.params.id), {
    $set: { config: config.parse(req.body) }, $inc: { revision: 1 },
  }, { returnDocument: "after" });
  if (!tag) throw createError("Puce introuvable", 404);
  res.json(tag);
});
TagRoutes.delete("/:id", requireAdmin, async (req, res) => {
  await Tag.deleteOne({ _id: z.uuid().parse(req.params.id) });
  res.sendStatus(204);
});

TagRoutes.post("/:id/scan", requireWritable, async (req: AuthRequest, res) => {
  const tag = await Tag.findById(z.uuid().parse(req.params.id)).lean();
  const user = req.user!;
  if (!tag || !tag.config.enabled) throw createError("Puce inconnue ou désactivée", 404);
  const data = config.parse(currentConfig(tag.config));
  if (data.members.length && !data.members.includes(user._id.toString())) throw createError("Puce réservée", 403);
  const now = new Date();
  const { day, hour } = mealClock(now, env.REMINDER_TIME_ZONE);
  if (hour < data.start || hour >= data.end) throw createError("Puce disponible de " + data.start + " h à " + data.end + " h.", 409);
  const claimed = await Tag.updateOne({
    _id: tag._id, revision: tag.revision,
    $or: [{ lastScan: null }, { lastScan: { $lte: new Date(+now - data.cooldown * 1000) } }],
  }, {
    $set: { lastScan: now },
    $push: { history: { $each: [{ by: user.name, at: now }], $slice: -10 } },
  });
  if (!claimed.matchedCount) throw createError("Scan récent ou puce modifiée. Patientez avant de rescanner.", 409);
  const messages = [];
  if (data.product) {
    const item = { title: data.product, user: user._id, username: user.name, priorityColor: 0, count: 1, checked: false };
    const available = { shoppingList: { $elemMatch: { title: data.product, checked: { $ne: true } } } };
    const added = !await ShoppingDay.exists(available) && (await ShoppingDay.updateOne({
      _id: await sharedListId(), $nor: [available],
    }, { $push: { shoppingList: item } })).modifiedCount;
    messages.push(added ? data.product + " ajouté aux courses." : "Article déjà dans les courses.");
  }
  if (data.action === "antipuce" || data.action === "vermifuge") {
    const date = day.split("-").reverse().join("/");
    await updateTacoField(data.action === "antipuce" ? "antiPuceDate" : "vermifugeDate", date);
    messages.push("Soin enregistré le " + date + ".");
  }
  if (data.meal) {
    const status = await confirmMeal("nfc", user, now, env.REMINDER_TIME_ZONE);
    messages.push(status === "saved" ? "Repas de Taco confirmé." :
      status === "already" ? "Repas déjà donné." : "Hors créneau pour Taco (6–12 h ou 18–22 h).");
  }
  res.json({ messages, page: data.page, minutes: data.minutes, name: data.name });
});
