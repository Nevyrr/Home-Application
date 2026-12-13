/**
 * Configuration du logging structuré avec Winston
 */
import winston from 'winston';

const { combine, timestamp, printf, colorize, errors } = winston.format;

const logFormat = printf(({ level, message, timestamp, stack }) => {
  return `${timestamp} [${level}]: ${stack || message}`;
});

export const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: combine(
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    logFormat
  ),
  transports: [
    new winston.transports.Console({
      format: combine(
        colorize(),
        logFormat
      ),
    }),
    // En production, on peut ajouter un fichier de log
    ...(process.env.NODE_ENV === 'production'
      ? [
          new winston.transports.File({ filename: 'error.log', maxsize: 5_000_000, maxFiles: 3, level: 'error' }),
          new winston.transports.File({ filename: 'combined.log', maxsize: 5_000_000, maxFiles: 3 }),
        ]
      : []),
  ],
});

