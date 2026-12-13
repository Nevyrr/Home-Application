import { randomUUID } from "node:crypto";
import mongoose from "mongoose";

export const slots = ["morning", "evening"] as const;
const hours = { morning: [6, 12], evening: [18, 22] };

export function mealClock(now: Date, zone = "Europe/Paris") {
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const [day, time] = format.format(now).split(" ");
  const hour = Number(time.slice(0, 2));
  const active = slots.find(slot => hour >= hours[slot][0] && hour < hours[slot][1]);
  return { day, time, hour, active };
}

export const Meal = mongoose.model("CocoMeal", new mongoose.Schema({
  _id: { type: String, required: true },
  userId: String, name: String, givenAt: Date, time: String, alertedAt: Date, alertId: String,
}));

// One document per household day and slot. The unique _id also arbitrates
// simultaneous first inserts, including a reminder racing a late confirmation.
async function claim(id: string, fields: Record<string, unknown>, alert = false) {
  try {
    const result = await Meal.updateOne({
      _id: id, givenAt: { $exists: false }, ...(alert && { alertedAt: { $exists: false } }),
    }, { $set: fields }, { upsert: true });
    return !!(result.modifiedCount || result.upsertedCount);
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) return false;
    throw error;
  }
}

export async function confirmMeal(input: unknown, user: { name: string; _id: unknown }, now: Date, zone: string, day?: string) {
  const clock = mealClock(now, zone);
  const slot = input === "nfc" ? clock.active : input;
  if (slot !== "morning" && slot !== "evening") return "outside";
  if (input !== "nfc" && day !== clock.day) return "stale";
  if (clock.hour < hours[slot][0]) return "early";
  const saved = await claim(clock.day + ":" + slot, {
    givenAt: now, time: clock.time, userId: String(user._id), name: user.name.trim().split(/\s+/)[0],
  });
  return saved ? "saved" : "already";
}

export async function todayMeals(now: Date, zone: string) {
  const { day, hour } = mealClock(now, zone);
  const records = await Meal.find({ _id: { $in: slots.map(slot => day + ":" + slot) } }).lean();
  return { day, meals: slots.map(slot => {
    const row = records.find(item => item._id === day + ":" + slot);
    const [start, end] = hours[slot];
    return { slot, start, end, available: hour >= start, name: row?.name, time: row?.time };
  }) };
}

export async function checkMeals(now: Date, zone: string, notify: (message: string, alertId: string) => Promise<void>) {
  const { day, hour } = mealClock(now, zone);
  for (const slot of slots) {
    if (hour < hours[slot][1]) continue;
    const alertId = randomUUID();
    if (await claim(day + ":" + slot, { alertedAt: now, alertId }, true)) {
      await notify("Personne n’a encore confirmé le repas de Taco ce " + (slot === "morning" ? "matin." : "soir."), alertId);
    }
  }
}
