import express from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAdmin } from "../middlewares/access.js";
import type { AuthRequest } from "../middlewares/auth.js";
import { asyncHandler, createError } from "../middlewares/errorHandler.js";
import Voucher from "../models/Voucher.js";
import { householdDay } from "../utils/taskRecurrence.js";
import { validate } from "../utils/validation.js";
import { voucherSite } from "../shared/voucherSite.js";
import { voucherWindow } from "../shared/priority.js";

export const voucherFields = z.object({
  store: z.string().trim().min(1).max(100).regex(/^[^\r\n]+$/),
  site: z.string().max(2048).transform(voucherSite).pipe(z.string().max(2048)).optional(),
  code: z.string().trim().max(300).optional(),
  cents: z.number().int().positive().max(99999999),
  expiry: z.iso.date(),
  notes: z.string().trim().max(500).default(""),
});
const revision = z.object({ revision: z.number().int().nonnegative() });
const change = z.union([revision.extend({ used: z.boolean() }), revision.extend(voucherFields.shape)]);
export const VoucherRoutes = express.Router();
VoucherRoutes.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});

VoucherRoutes.use(requireAdmin);
VoucherRoutes.get("/urgent", asyncHandler(async (_req, res) => {
  const today = householdDay(new Date(), env.REMINDER_TIME_ZONE).toISOString().slice(0, 10);
  const items = await Voucher.find(voucherWindow(today))
    .select("store cents expiry").sort({ expiry: 1 }).lean();
  res.json({ today, items });
}));

VoucherRoutes.get("/", asyncHandler(async (_req, res) => {
  const today = householdDay(new Date(), env.REMINDER_TIME_ZONE).toISOString().slice(0, 10);
  const items = await Voucher.find().select("store site cents expiry used __v").sort({ expiry: 1 }).lean();
  res.json({ today, items });
}));

VoucherRoutes.post("/", validate(voucherFields), asyncHandler(async (req: AuthRequest, res) => {
  await Voucher.create({ ...req.body, creator: req.user!._id });
  res.status(201).json({ success: true });
}));

VoucherRoutes.param("id", (_req, _res, next, id) =>
  next(/^[a-f0-9]{24}$/.test(id) ? undefined : createError("Identifiant invalide", 400)));
const conflict = () => createError("Ce bon a changé. Actualisez la liste.", 409);

VoucherRoutes.get("/:id", asyncHandler(async (req, res) => {
  const item = await Voucher.findById(req.params.id).select("notes __v +code").lean();
  if (!item) throw createError("Bon introuvable", 404);
  res.json(item);
}));

VoucherRoutes.patch("/:id", validate(change), asyncHandler(async (req, res) => {
  const { revision, ...fields } = req.body;
  const result = await Voucher.updateOne({ _id: req.params.id, __v: revision }, { $set: fields, $inc: { __v: 1 } });
  if (!result.modifiedCount) throw conflict();
  res.json({ success: true });
}));

VoucherRoutes.delete("/:id", validate(revision), asyncHandler(async (req, res) => {
  const result = await Voucher.deleteOne({ _id: req.params.id, __v: req.body.revision });
  if (!result.deletedCount) throw conflict();
  res.json({ success: true });
}));
