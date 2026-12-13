import type { Request, Response, NextFunction } from "express";
import User from "../models/UserModel.js";
import { IUser } from "../types/index.js";
import { createError } from "./errorHandler.js";
import { verifyToken } from "../utils/tokenUtils.js";
import { normalizeAccessLevel, syncUserAccessState } from "../utils/userAccess.js";

interface AuthRequest extends Request {
  user?: IUser | null;
  sessionId?: string;
}

const auth = async (req: AuthRequest, _res: Response, next: NextFunction): Promise<void> => {
  try {
    // Check if the request headers contains the authorization key
    const { authorization } = req.headers;
    if (!authorization) {
      return next(createError("Token d'autorisation manquant", 401));
    }

    // Grab the token from headers (taking the "Bearer " string away)
    const token = /^Bearer ([^\s]+)$/i.exec(authorization)?.[1];
    if (!token) {
      return next(createError("Format de token invalide", 401));
    }

    // Verify and decode the token
    const decoded = verifyToken(token);

    if (decoded.type !== 'access') {
      return next(createError("Type de token invalide. Utilisez un token d'accès", 401));
    }

    req.sessionId = decoded.sid;
    const user = await User.findOne({ _id: decoded._id, "sessions.sid": decoded.sid }).select("_id name email receiveEmail isAdmin accessLevel");
    if (user) {
      await syncUserAccessState(user);
      req.user = {
        _id: user._id,
        name: user.name,
        email: user.email,
        password: '', // Not needed for auth request
        receiveEmail: user.receiveEmail,
        isAdmin: user.isAdmin,
        accessLevel: normalizeAccessLevel(user.accessLevel),
      } as IUser;
    } else {
      req.user = null;
    }

    if (!req.user) {
      return next(createError("Utilisateur non trouvé", 401));
    }

    // Go to the next function/middleware
    next();
  } catch (error: any) {
    // Si c'est déjà une AppError, la transmettre
    if (error.statusCode) {
      return next(error);
    }
    if (error.name === 'JsonWebTokenError') {
      return next(createError("Token invalide", 401));
    }
    if (error.name === 'TokenExpiredError') {
      return next(createError("Token expiré. Veuillez vous reconnecter ou rafraîchir votre token", 401));
    }
    return next(error);
  }
};

export default auth;
export type { AuthRequest };

