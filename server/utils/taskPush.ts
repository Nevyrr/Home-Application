import cron from "node-cron";
import { getMessaging } from "firebase-admin/messaging";
import ReminderPost from "../models/ReminderPostModel.js";
import User from "../models/UserModel.js";
import { Device } from "./cocoPush.js";
import { mealClock } from "./cocoMeals.js";
import { logger } from "./logger.js";

type TaskMessage = { title: string; body: string; taskId: string; taskKey: string };
async function deliverPush(tokens: string[], data: TaskMessage, ttl: number) {
  return getMessaging().sendEachForMulticast({
    tokens, data,
    android: { priority: "high", ttl: ttl * 1000 },
    webpush: { headers: { TTL: String(ttl) } },
    apns: {
      headers: { "apns-expiration": String(Math.floor(Date.now() / 1000) + ttl) },
      payload: { aps: { alert: { title: data.title, body: data.body }, sound: "default" } },
    },
  });
}

export async function sendDueTasks(now: Date, timezone: string, deliver = deliverPush) {
  const { day, time, hour } = mealClock(now, timezone);
  if (hour < 8) return;
  const dueDate = new Date(day);
  const ttl = Math.min(3600, (24 - hour) * 3600 - Number(time.slice(3)) * 60 - now.getSeconds());
  const due = await ReminderPost.find({ dueDate, status: { $ne: "done" }, assignee: { $ne: null } })
    .select("title assignee +pushReceipts").lean();
  for (const task of due) {
    const receipt = day + ":" + task.assignee;
    if (task.pushReceipts?.includes(receipt)) continue;
    const user = await User.findById(task.assignee).select("sessions.sid").lean();
    if (!user?.sessions?.length) continue;
    const tokens = await Device.distinct("_id", { userId: user._id, sid: { $in: user.sessions.map(s => s.sid) } });
    if (!tokens.length) continue;
    // The claim is conditional on the current occurrence, including concurrent edits or completion.
    const claim = await ReminderPost.updateOne({
      _id: task._id, dueDate, assignee: task.assignee, status: { $ne: "done" }, pushReceipts: { $ne: receipt },
    }, { $addToSet: { pushReceipts: receipt } }, { timestamps: false });
    if (!claim.modifiedCount) continue;
    const taskId = String(task._id);
    const data = { title: "Tâche à faire aujourd’hui", body: task.title, taskId, taskKey: taskId + ":" + day };
    try {
      const result = await deliver(tokens, data, ttl);
      const invalid = tokens.filter((_, i) => result.responses[i].error?.code === "messaging/registration-token-not-registered");
      if (invalid.length) await Device.deleteMany({ _id: { $in: invalid }, userId: user._id });
      // Retry only confirmed total failures. A partial batch must not notify successful devices twice.
      if (result.failureCount === tokens.length) {
        await ReminderPost.updateOne({ _id: task._id }, { $pull: { pushReceipts: receipt } }, { timestamps: false });
      }
    } catch (error) {
      logger.error("Envoi du rappel de tâche incertain", { error, taskId });
    }
  }
}

export function startTaskChecks(timezone: string) {
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) return;
  const run = () => sendDueTasks(new Date(), timezone).catch(error => logger.error("Rappels des tâches", { error }));
  cron.schedule("* * * * *", run, { timezone });
  void run();
}
