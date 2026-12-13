import mongoose from "mongoose";
import cron from "node-cron";
import { initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import User from "../models/UserModel.js";
import { checkMeals, Meal, mealClock } from "./cocoMeals.js";
import { logger } from "./logger.js";

export const Device = mongoose.model("MealDevice", new mongoose.Schema({
  remindAt: Date, remindId: String,
  sid: { type: String, required: true },
  _id: { type: String, required: true }, userId: { type: mongoose.Schema.Types.ObjectId, required: true },
}));

type Deliver = (tokens: string[], body: string, alertId: string) => Promise<{
  failureCount: number; responses: { error?: { code: string } }[];
}>;

const deliverPush: Deliver = (tokens, body, alertId) => getMessaging().sendEachForMulticast({
  tokens, data: { title: "Repas de Taco", body, alertId },
  android: { priority: "high", ttl: 3_600_000 },
  webpush: { headers: { TTL: "3600" } },
  apns: {
    headers: { "apns-expiration": String(Math.floor(Date.now() / 1000) + 3600) },
    payload: { aps: { alert: { title: "Repas de Taco", body }, category: "COCO", sound: "default" } },
  },
});

export async function sendMealAlert(body: string, alertId: string, deliver: Deliver = deliverPush) {
  const members = await User.find().select("sessions.sid").lean();
  const active = members.flatMap(user => (user.sessions ?? []).map(({ sid }) => ({ userId: user._id, sid })));
  if (!active.length) return;
  const tokens = await Device.distinct("_id", { $or: active });
  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    const result = await deliver(batch, body, alertId);
    const invalid = batch.filter((_, index) =>
      result.responses[index].error?.code === "messaging/registration-token-not-registered");
    if (invalid.length) await Device.deleteMany({ _id: { $in: invalid } });
    if (result.failureCount) logger.warn("Échecs push Taco", { count: result.failureCount });
  }
}

export async function sendSnoozed(now: Date, timezone: string, deliver: Deliver = deliverPush) {
  const { day } = mealClock(now, timezone);
  const due = await Device.find({ remindAt: { $lte: now } }).lean();
  for (const device of due) {
    const claimed = await Device.updateOne({
      _id: device._id, sid: device.sid, remindAt: device.remindAt, remindId: device.remindId,
    }, { $unset: { remindAt: 1, remindId: 1 } });
    if (!claimed.matchedCount || !device.remindId) continue;
    const meal = await Meal.findOne({ alertId: device.remindId, givenAt: null }).lean();
    if (!meal?._id.startsWith(day + ":")) continue;
    if (!await User.exists({ _id: device.userId, "sessions.sid": device.sid })) continue;
    await deliver([device._id], "Repas de Taco à confirmer ce " + (meal._id.endsWith("morning") ? "matin." : "soir."), device.remindId);
  }
}

export function startMealChecks(timezone: string) {
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    logger.warn("Push Taco désactivé : GOOGLE_APPLICATION_CREDENTIALS absent");
    return;
  }
  initializeApp();
  const run = () => checkMeals(new Date(), timezone, sendMealAlert)
    .catch(error => logger.error("Erreur de rappel Taco", { error }));
  cron.schedule("0 12,22 * * *", run, { timezone });
  cron.schedule("* * * * *", () => sendSnoozed(new Date(), timezone)
    .catch(error => logger.error("Erreur de rappel différé", { error })));
  void run();
}
