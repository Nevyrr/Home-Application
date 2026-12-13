import express from "express";
import auth, { type AuthRequest } from "../middlewares/auth.js";
import { requireWritable } from "../middlewares/access.js";
import { createError } from "../middlewares/errorHandler.js";
import { env } from "../config/env.js";
import { confirmMeal, todayMeals, Meal, mealClock } from "../utils/cocoMeals.js";
import { Device } from "../utils/cocoPush.js";

export const CocoRoutes = express.Router();
CocoRoutes.get("/taco/meals", auth, async (_req, res) => {
  res.set("Cache-Control", "no-store").json(await todayMeals(new Date(), env.REMINDER_TIME_ZONE));
});

CocoRoutes.post("/taco/meals", auth, requireWritable, async (req: AuthRequest, res) => {
  const { slot, day } = req.body ?? {};
  if (!req.is("application/json") || !["morning", "evening", "nfc"].includes(slot)) {
    throw createError("Repas invalide", 400);
  }
  const status = await confirmMeal(slot, req.user!, new Date(), env.REMINDER_TIME_ZONE, day);
  res.json({ status });
});

CocoRoutes.post("/taco/alert", auth, requireWritable, async (req: AuthRequest, res) => {
  const { alertId, action } = req.body ?? {};
  if (typeof alertId !== "string" || !/^[a-f0-9-]{36}$/.test(alertId) || !["fed", "later"].includes(action)) {
    throw createError("Action invalide", 400);
  }
  const meal = await Meal.findOne({ alertId }).lean();
  const now = new Date();
  const { day } = mealClock(now, env.REMINDER_TIME_ZONE);
  if (!meal?._id.startsWith(day + ":")) throw createError("Cette alerte a expiré.", 409);
  if (meal.givenAt) return void res.json({ message: "Repas déjà donné." });
  if (action === "later") {
    const result = await Device.updateOne({ userId: req.user!._id, sid: req.sessionId }, {
      $set: { remindAt: new Date(+now + 15 * 60_000), remindId: alertId },
    });
    if (!result.matchedCount) throw createError("Activez les notifications sur cet appareil.", 409);
    return void res.json({ message: "Rappel dans 15 minutes si le repas reste à confirmer." });
  }
  const status = await confirmMeal(meal._id.split(":")[1], req.user!, now, env.REMINDER_TIME_ZONE, day);
  if (status !== "saved" && status !== "already") throw createError("Ce repas ne peut pas être validé maintenant.", 409);
  res.json({ message: status === "saved" ? "Repas de Taco confirmé." : "Repas déjà donné." });
});

CocoRoutes.put("/meal-device", auth, async (req: AuthRequest, res) => {
  const { token, enabled } = req.body ?? {};
  if (typeof token !== "string" || !/^[\w:-]{20,2048}$/.test(token) || typeof enabled !== "boolean") {
    throw createError("Appareil invalide", 400);
  }
  const userId = req.user!._id;
  if (enabled) await Device.updateOne({ _id: token }, { $set: { userId, sid: req.sessionId } }, { upsert: true });
  else await Device.deleteOne({ _id: token, userId });
  res.sendStatus(204);
});
