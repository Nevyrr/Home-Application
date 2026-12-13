import mongoose from "mongoose";

const schema = new mongoose.Schema({
  creator: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
  store: { type: String, required: true },
  code: { type: String, default: "", select: false },
  cents: { type: Number, required: true },
  expiry: { type: String, required: true, index: true },
  site: String,
  notes: String,
  used: { type: Boolean, default: false },
  pushFor: String,
  emailFor: String,
}, { timestamps: true });

export default mongoose.model("Voucher", schema);
