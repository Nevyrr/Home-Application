import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";

interface TokenPayload {
  _id: string;
  type: "access" | "refresh";
  sid: string;
}

export function createAccessToken(_id: string, sid: string) {
  return jwt.sign({ _id, sid, type: "access" }, env.SECRET, {
    algorithm: "HS256", expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions["expiresIn"],
  });
}

export function createRefreshToken(_id: string, sid: string) {
  return jwt.sign({ _id, sid, type: "refresh" }, env.SECRET, {
    algorithm: "HS256", jwtid: randomUUID(), expiresIn: env.REFRESH_TOKEN_TTL as jwt.SignOptions["expiresIn"],
  });
}

export function verifyToken(token: string): TokenPayload {
  const payload = jwt.verify(token, env.SECRET, { algorithms: ["HS256"] });
  if (typeof payload === "string" || typeof payload.exp !== "number" ||
      typeof payload._id !== "string" || !/^[a-f\d]{24}$/i.test(payload._id) ||
      typeof payload.sid !== "string" || !payload.sid ||
      (payload.type !== "access" && payload.type !== "refresh")) {
    throw new jwt.JsonWebTokenError("Session invalide");
  }
  return payload as TokenPayload;
}
