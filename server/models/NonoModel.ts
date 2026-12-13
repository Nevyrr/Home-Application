import mongoose, { Schema, Model } from "mongoose";
import { INono } from "../types/index.js";

const DEFAULT_NONO_BIRTH_DATE = "18/03/2026";

const NonoSchema = new Schema<INono>(
  {
    vaccineIntervalMonths: { type: Number, default: null, min: 1, max: 1200, validate: (value: number | null) => value === null || Number.isInteger(value) },
    birthDate: {
      type: String,
      default: DEFAULT_NONO_BIRTH_DATE,
    },
    checkupTime: { type: String, default: "" },
    checkupDate: {
      type: String,
      default: "",
    },
    vaccineDate: {
      type: String,
      default: "",
    },
    vaccineReminder: {
      type: String,
      default: "",
    },
    notes: {
      type: String,
      default: "",
    },
    bottleEntries: {
      type: [
        {
          date: {
            type: String,
            required: true,
          },
          timestamp: {
            type: String,
          },
          amountMl: {
            type: Number,
            required: true,
            min: 0,
          },
        },
      ],
      default: [],
    },
    weightEntries: {
      type: [
        {
          date: {
            type: String,
            required: true,
          },
          weightKg: {
            type: Number,
            required: true,
            min: 0,
          },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

const NonoModel: Model<INono> = mongoose.model<INono>("Nono", NonoSchema);

export default NonoModel;
