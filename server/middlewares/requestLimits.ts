import express, { type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { createError } from "./errorHandler.js";

export const parseApiRequest = express.Router();
parseApiRequest.use("/users", express.json({ limit: "16kb", inflate: false }));
parseApiRequest.use(express.json({ limit: "256kb", inflate: false }));
parseApiRequest.use(express.urlencoded({ extended: false, limit: "32kb", parameterLimit: 100, inflate: false }));

// Multer buffers images in memory. Reserve capacity before parsing a multipart body.
let uploads = 0;
const reserveUpload: RequestHandler = (req, res, next) => {
  if (!req.is("multipart/form-data")) return next(createError("Formulaire attendu", 415));
  if (Number(req.headers["content-length"]) > 11 * 1024 * 1024) return next(createError("Fichier trop volumineux", 413));
  if (uploads >= 3) return next(createError("Envois en cours, réessayez plus tard", 429));
  uploads++;
  res.once("close", () => { uploads--; });
  next();
};

export const limitUploads = [
  rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }),
  reserveUpload,
];
