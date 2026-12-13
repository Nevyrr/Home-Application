import type { Priority } from "../shared/priority.js";
import { Document, Types } from "mongoose";

export type UserAccessLevel = "writable" | "readonly";
export type UserRole = "admin" | UserAccessLevel;

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password: string;
  googleId?: string | null;
  receiveEmail: boolean;
  isAdmin: boolean;
  accessLevel: UserAccessLevel;
  sessions: { sid: string; digest: string }[];
  passwordResetToken?: string | null;
  passwordResetExpiresAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IShoppingPost {
  _id?: Types.ObjectId;
  user: Types.ObjectId;
  username: string;
  title: string;
  count: number;
  unit?: string;
  priorityColor: Priority;
  checked?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IShoppingDay extends Document {
  _id: Types.ObjectId;
  name: string;
  shoppingList: IShoppingPost[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IReminderPost extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  username: string;
  title: string;
  body: string;
  priorityColor: Priority;
  status: "todo" | "doing" | "done";
  dueDate?: Date | null;
  dueTime?: string | null;
  amount?: number | null;
  dueDateNotifiedAt?: Date | null;
  assignee?: Types.ObjectId | null;
  pushReceipts?: string[];
  sortOrder: number;
  recurrence?: "none" | "daily" | "weekly" | "monthly";
  recurrenceDay?: number | null;
  completionHistory?: Array<{ completedAt: Date; dueDate: Date | null }>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ITaco extends Document {
  _id: Types.ObjectId;
  vermifugeDate: string;
  vermifugeReminder: string;
  vermifugeIntervalMonths?: number | null;
  antiPuceDate: string;
  antiPuceReminder: string;
  antiPuceIntervalMonths?: number | null;
  groomingDate: string;
  groomingTime?: string;
  annualVaccineDate: string;
  annualVaccineReminder: string;
  annualVaccineIntervalMonths?: number | null;
  birthDate: string;
  weightKg: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface INono extends Document {
  _id: Types.ObjectId;
  birthDate: string;
  checkupDate: string;
  checkupTime?: string;
  vaccineDate: string;
  vaccineReminder: string;
  vaccineIntervalMonths?: number | null;
  notes: string;
  bottleEntries: INonoBottleEntry[];
  weightEntries: INonoWeightEntry[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface INonoBottleEntry {
  _id?: Types.ObjectId;
  date?: string;
  timestamp?: string;
  amountMl: number;
}

export interface INonoWeightEntry {
  _id?: Types.ObjectId;
  date: string;
  weightKg: number;
}

export interface AuthRequest extends Request {
  userId?: string;
  user?: IUser;
}

