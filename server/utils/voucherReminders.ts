import cron from "node-cron";
import { isEmailConfigured, sendEmail } from "../config/nodeMailConfig.js";
import Voucher from "../models/Voucher.js";
import User from "../models/UserModel.js";
import { voucherWindow } from "../shared/priority.js";
import { Device } from "./cocoPush.js";
import { mealClock } from "./cocoMeals.js";
import { deliverPush } from "./taskPush.js";
import { logger } from "./logger.js";

export async function sendVoucherReminders(now: Date, timezone: string, channels = {
  email: isEmailConfigured() ? sendEmail : undefined,
  push: process.env.GOOGLE_APPLICATION_CREDENTIALS ? deliverPush : undefined,
}) {
  const { day, hour } = mealClock(now, timezone);
  if (hour < 8 || (!channels.email && !channels.push)) return;
  const items = await Voucher.find(voucherWindow(day))
    .select("creator expiry emailFor pushFor __v").lean();
  for (const item of items) {
    const { _id, expiry, creator, __v } = item;
    const email = item.emailFor !== expiry && channels.email;
    const push = item.pushFor !== expiry && channels.push;
    if (!push && !email) continue;
    const user = await User.findById(creator).select("isAdmin email sessions.sid").lean();
    if (!user?.isAdmin) continue;
    const body = "Un bon d’achat arrive à expiration. Consultez vos bons dans Maison.";
    // One claim per expiry and channel, including catch-up after downtime or late entry.
    async function once(field: "emailFor" | "pushFor", deliver: () => Promise<void>) {
      const claim = await Voucher.updateOne({ _id, __v, expiry, used: false, [field]: { $ne: expiry } },
        { $set: { [field]: expiry } }, { timestamps: false });
      if (!claim.modifiedCount) return;
      try {
        await deliver();
      } catch {
        await Voucher.updateOne({ _id, [field]: expiry }, { $unset: { [field]: 1 } }, { timestamps: false });
        logger.error("Échec du rappel de bon", { field, _id });
      }
    }
    if (email && user.email) {
      await once("emailFor", () => email(user.email, "Bon d’achat à utiliser bientôt",
        body));
    }
    if (push && user.sessions?.length) {
      const tokens = await Device.distinct("_id", { userId: creator, sid: { $in: user.sessions.map(s => s.sid) } });
      if (!tokens.length) continue;
      await once("pushFor", async () => {
        const result = await push(tokens, { title: "Bon d’achat à utiliser", body, voucherKey: String(_id) }, 3600);
        if (result.failureCount === tokens.length) throw new Error("Push refusé");
      });
    }
  }
}

export function startVoucherChecks(timezone: string) {
  const run = () => sendVoucherReminders(new Date(), timezone).catch(error => logger.error("Rappels des bons", { error }));
  cron.schedule("*/15 * * * *", run, { timezone });
  void run();
}
