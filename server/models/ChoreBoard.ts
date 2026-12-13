import { model, Schema } from "mongoose";
import type { Plan } from "../utils/chores.js";

export interface Board extends Plan {
  _id: string;
  manager: string;
  revision: number;
}

const chore = new Schema<Plan["chores"][number]>({
  title: { type: String, required: true },
  weight: { type: Number, required: true, min: 1, max: 5 },
}, { _id: false });

export default model<Board>("ChoreBoard", new Schema<Board>({
  _id: String,
  manager: { type: String, required: true },
  revision: { type: Number, required: true },
  start: { type: String, required: true },
  days: { type: Number, required: true },
  members: [String],
  chores: [chore],
}, { versionKey: false }));
