import mongoose, { Schema, Model } from "mongoose";
import { IShoppingDay, IShoppingPost } from "../types/index.js";

// Creating shopping post schema using Mongoose Schema class
const ShoppingPostSchema = new Schema<IShoppingPost>({
    user: {
        type: Schema.Types.ObjectId,
        required: true,
        ref: "User"
    },
    username: {
        type: String,
        required: true
    },
    title: {
        type: String,
        required: true,
    },
    count: {
        type: Number,
        required: true,
    },
    unit: {
        type: String,
        required: false
    },
    priorityColor: {
        type: Number,
        required: true,
    },
    checked: {
        type: Boolean,
        required: false,
        default: false,
    }
}, { timestamps: true });

const ShoppingListDaySchema = new Schema<IShoppingDay>({
    name: {
        type: String,
        required: true
    },
    shoppingList: {
        type: [ShoppingPostSchema],
        required: true,
        default: []
    },
}, { timestamps: true });


// Creating a model from schema
const ShoppingDay: Model<IShoppingDay> = mongoose.model<IShoppingDay>("ShoppingDay", ShoppingListDaySchema);

// Existing installations may have several baskets. Keep the oldest ID for NFC tags.
// An indexed upsert also gives a new household one stable list on concurrent first use.
export async function sharedListId() {
  const first = await ShoppingDay.findOne().sort({ _id: 1 }).select("_id").lean();
  if (first) return first._id;
  const id = new mongoose.Types.ObjectId("000000000000000000000001");
  await ShoppingDay.updateOne({ _id: id }, { $setOnInsert: { name: "Courses", shoppingList: [] } }, { upsert: true });
  return id;
}

export default ShoppingDay;

