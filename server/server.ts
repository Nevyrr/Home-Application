import "dotenv/config";
import express from "express";
import { parseApiRequest } from "./middlewares/requestLimits.js";
import { createServer } from "node:http";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";
import { ShoppingPostsRoutes } from "./routes/ShoppingPostsRoutes.js";
import { UsersRoutes } from "./routes/UsersRoutes.js";
import { ChoresRoutes } from "./routes/ChoresRoutes.js";
import { ReminderPostsRoutes } from "./routes/ReminderPostsRoutes.js";
import { TacoRoutes } from "./routes/TacoRoutes.js";
import { NonoRoutes } from "./routes/NonoRoutes.js";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { serveClient } from "./utils/serveClient.js";
import { configureTrustProxy } from "./utils/proxy.js";
import { isEmailConfigured, verifyEmailTransport } from "./config/nodeMailConfig.js";
import { TagRoutes } from "./routes/TagRoutes.js";
import { CocoRoutes } from "./routes/CocoRoutes.js";
import { VoucherRoutes } from "./routes/VoucherRoutes.js";
import { startVoucherChecks } from "./utils/voucherReminders.js";
import { startTaskChecks } from "./utils/taskPush.js";
import { startMealChecks } from "./utils/cocoPush.js";
import auth from "./middlewares/auth.js";
import { closeHouseholdStreams, householdEvents, announceHouseholdChanges } from "./utils/householdEvents.js";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
const app = express();
configureTrustProxy(app);
app.disable("x-powered-by");

app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    crossOriginResourcePolicy: false,
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", "https://accounts.google.com", "https://apis.google.com"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        frameSrc: ["'self'", "https://accounts.google.com"],
        connectSrc: ["https://api.open-meteo.com", "https://api.bigdatacloud.net", "https://firebaseinstallations.googleapis.com", "https://fcmregistrations.googleapis.com", "'self'", "https://accounts.google.com", "https://oauth2.googleapis.com", "https://www.googleapis.com"],
        imgSrc: ["'self'", "data:", "blob:"],
      },
    },
  })
);

// Les apps Capacitor (Android/iOS) sont chargees depuis une origine locale au bundle
// (pas le nom de domaine du backend) : on l'autorise en plus du site web, quelle que soit
// la variante d'origine utilisee selon la plateforme/version de Capacitor.
const CAPACITOR_ORIGINS = ["https://localhost", "capacitor://localhost", "http://localhost"];

app.use(
  cors({
    origin: [
      ...(env.NODE_ENV === "production" ? [process.env.FRONTEND_URL].filter((s): s is string => !!s) : ["http://localhost:5173"]),
      ...CAPACITOR_ORIGINS,
    ],
    credentials: false,
  })
);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  skip: (req) => req.method === "GET",
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: "Trop de requetes depuis cette IP, veuillez reessayer plus tard.",
      meta: {
        timestamp: new Date().toISOString(),
        path: req.path,
      },
    });
  },
});

// Shared screens refresh after household events; reads get their own budget so they
// cannot consume the existing write/login budget during a shopping trip.
const readLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  skip: (req) => req.method !== "GET",
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
}, readLimiter, limiter);
app.use("/api", parseApiRequest);
app.use("/api", express.json({ limit: "256kb", inflate: false }),
  express.urlencoded({ extended: false, limit: "32kb", parameterLimit: 100, inflate: false }));

let stopping = false;
app.get("/healthz", (_req, res) => {
  const ready = !stopping && mongoose.connection.readyState === 1;
  res.set("Cache-Control", "no-store").status(ready ? 200 : 503).json({ ready });
});

app.get("/api/household/events", auth, householdEvents);
app.use(announceHouseholdChanges);
app.use("/api", CocoRoutes);
app.use("/api/tags", auth, TagRoutes);

const packageId = "com.davinhub.app";
app.get("/.well-known/assetlinks.json", (_req, res) => {
  const fingerprints = process.env.ANDROID_SHA256?.split(",").map(value => value.trim());
  res.json(fingerprints?.length ? [{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: packageId, sha256_cert_fingerprints: fingerprints },
  }] : []);
});
app.get("/.well-known/apple-app-site-association", (_req, res) => {
  const team = process.env.APPLE_TEAM_ID;
  res.json({ applinks: { apps: [], details: team ? [{
    appID: team + "." + packageId, paths: ["/taco/nfc", "/nfc/*"],
  }] : [] } });
});
app.use("/api/vouchers", auth, VoucherRoutes);
app.use("/api/chores", auth, ChoresRoutes);
app.use("/api/shopping-posts", ShoppingPostsRoutes);
app.use("/api/reminder-posts", ReminderPostsRoutes);
app.use("/api/taco", TacoRoutes);
app.use("/api/nono", NonoRoutes);
app.use("/api/users", UsersRoutes);

const clientDistPath = path.join(path.dirname(dirname), "client/dist");

serveClient(app, clientDistPath);

app.use(errorHandler);

mongoose
  .connect(env.DB_URI, { dbName: "home_app" })
  .then(() => {
    logger.info("Connected to DB successfully");
    if (isEmailConfigured()) {
      void verifyEmailTransport()
        .then(() => logger.info("Connexion email vérifiée"))
        .catch((error) => logger.error("La connexion email ne fonctionne pas", { error }));
    } else {
      logger.warn("Emails désactivés : EMAIL_USER ou EMAIL_PASS manquant");
    }
    startMealChecks(env.REMINDER_TIME_ZONE);
    startVoucherChecks(env.REMINDER_TIME_ZONE);
    startTaskChecks(env.REMINDER_TIME_ZONE);
    const port = parseInt(env.PORT, 10);

    const server = createServer({ headersTimeout: 15_000, requestTimeout: 120_000, keepAliveTimeout: 5_000 }, app);
    server.maxHeadersCount = 100;
    const shutdown = () => {
      if (stopping) return;
      stopping = true;
      logger.info("Stopping HTTP server");
      setTimeout(() => {
        logger.error("Server shutdown timed out");
        process.exit(1);
      }, 20_000).unref();
      server.close((error) => {
        mongoose.disconnect().then(
          () => process.exit(error ? 1 : 0),
          () => process.exit(1),
        );
      });
      closeHouseholdStreams();
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
    server.listen(port, () => {
      logger.info(`Server listening on port ${port}`);
      logger.info(`Environment: ${env.NODE_ENV}`);
    });
  })
  .catch((err) => {
    logger.error("Failed to connect to database", { name: err.name });
    process.exit(1);
  });
