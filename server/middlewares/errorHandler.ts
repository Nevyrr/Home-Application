/**
 * Middleware de gestion centralisée des erreurs
 */
import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { logger } from '../utils/logger.js';
import { sendError, sendValidationError } from '../utils/apiResponse.js';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  errors?: Record<string, string[]>;
}

/**
 * Crée une erreur opérationnelle personnalisée
 */
export const createError = (
  message: string,
  statusCode: number = 500,
  errors?: Record<string, string[]>
): AppError => {
  const error: AppError = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  if (errors) {
    error.errors = errors;
  }
  return error;
};

/**
 * Gère les erreurs de validation Zod
 */
const handleZodError = (err: ZodError): { message: string; errors: Record<string, string[]> } => {
  const errors: Record<string, string[]> = {};
  
  err.issues.forEach((issue) => {
    const path = issue.path.join('.');
    if (!errors[path]) {
      errors[path] = [];
    }
    errors[path].push(issue.message);
  });

  return {
    message: 'Erreurs de validation',
    errors,
  };
};

/**
 * Gère les erreurs MongoDB
 */
const handleMongoError = (err: any): { message: string; statusCode: number; errors?: Record<string, string[]> } => {
  // Erreur de duplication (unique constraint)
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return {
      message: `${field} est déjà utilisé`,
      statusCode: 409, // Conflict
    };
  }

  // Erreur de validation Mongoose
  if (err.name === 'ValidationError') {
    const errors: Record<string, string[]> = {};
    Object.keys(err.errors).forEach((key) => {
      errors[key] = [err.errors[key].message];
    });
    return {
      message: 'Erreurs de validation',
      statusCode: 400,
      errors,
    };
  }

  // Erreur de cast (ObjectId invalide)
  if (err.name === 'CastError') {
    return {
      message: 'ID invalide',
      statusCode: 400,
    };
  }

  return {
    message: 'Erreur de base de données',
    statusCode: 500,
  };
};

/**
 * Middleware de gestion des erreurs
 */
export const errorHandler = (
  err: AppError | Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = 500;
  let message = 'Une erreur interne est survenue';
  let errors: Record<string, string[]> | undefined;

  // Erreur personnalisée AppError
  if (res.headersSent) return _next(err);
  if (err.name === "MulterError") {
    statusCode = (err as { code?: string }).code === "LIMIT_FILE_SIZE" ? 413 : 400;
    message = "Fichier invalide ou trop volumineux";
  } else if ((err as AppError).statusCode && !(err as AppError).isOperational) {
    statusCode = (err as AppError).statusCode!;
    message = statusCode === 413 ? "Requête trop volumineuse" : "Requête invalide";
  } else if ((err as AppError).statusCode) {
    statusCode = (err as AppError).statusCode!;
    message = err.message;
    errors = (err as AppError).errors;
  }
  // Erreur de validation Zod
  else if (err instanceof ZodError) {
    const zodError = handleZodError(err);
    statusCode = 400;
    message = zodError.message;
    errors = zodError.errors;
  }
  // Erreur MongoDB
  else if (err instanceof mongoose.Error || err.name === 'MongoServerError') {
    const mongoError = handleMongoError(err);
    statusCode = mongoError.statusCode;
    message = mongoError.message;
    errors = mongoError.errors;
  }
  // Erreur standard
  else {
    message = err.message || message;
  }

  // Never log a request body, credentials or database values from a raw exception.
  if (statusCode >= 500) logger.error(`[${statusCode}] ${req.method} ${err.name}`);
  const responseMessage = statusCode >= 500 ? 'Une erreur interne est survenue' : message;

  // Envoyer la réponse avec le format standardisé
  if (errors) {
    sendValidationError(res, errors, responseMessage);
  } else {
    sendError(res, responseMessage, statusCode);
  }
};

/**
 * Wrapper pour les fonctions async qui gère automatiquement les erreurs
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

