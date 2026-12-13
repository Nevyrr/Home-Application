import TacoModel from "../models/TacoModel.js";
import { createError } from "../middlewares/errorHandler.js";
import { buildCareDateUpdate } from "./careSchedule.js";

type TacoField =
  | "vermifugeDate"
  | "vermifugeReminder"
  | "antiPuceDate"
  | "antiPuceReminder"
  | "groomingDate"
  | "annualVaccineDate"
  | "annualVaccineReminder";

export const updateTacoField = async (field: TacoField, date: string, time?: unknown) => {
  const current = field.endsWith("Date") ? await TacoModel.findOne().lean() : null;
  const update = buildCareDateUpdate("taco", field, date, { ...current }, time);
  const updatedTaco = await TacoModel.findOneAndUpdate(
    {},
    { $set: update },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
  );

  if (!updatedTaco) {
    throw createError("Donnees Taco non trouvees", 404);
  }

  return updatedTaco;
};
