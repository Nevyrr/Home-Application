import express from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  registerUser,
  loginUser,
  loginWithGoogle,
  updateUser,
  forgotPassword,
  resetPassword,
  listUsers,
  updateUserAccess,
  deleteUserAccount,
  refreshToken,
  verifyAuth,
  logout,
} from '../controllers/UsersController.js';
import { validate } from '../utils/validation.js';
import { adminUserRoleSchema, forgotPasswordSchema, registerSchema, loginSchema, resetPasswordSchema, updateUserSchema } from '../utils/validation.js';
import { asyncHandler } from '../middlewares/errorHandler.js';
import auth from '../middlewares/auth.js';
import { requireAdmin } from '../middlewares/access.js';
import { z } from 'zod';

// Creating an instance of Express router
const router = express.Router();

// Limiteur dedie aux routes sensibles (login/register/reset) pour freiner le bruteforce,
// en plus du rate-limit global applique a toute l'API
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: "Trop de tentatives, veuillez reessayer plus tard.",
      meta: {
        timestamp: new Date().toISOString(),
        path: req.path,
      },
    });
  },
});

// Public routes
router.post('/', authLimiter, validate(registerSchema), asyncHandler(registerUser));
router.post('/login', authLimiter, validate(loginSchema), asyncHandler(loginUser));
router.post('/google', authLimiter, validate(z.object({ credential: z.string().min(1) })), asyncHandler(loginWithGoogle));
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), asyncHandler(forgotPassword));
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), asyncHandler(resetPassword));
const sessionLimiter = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });
router.post('/refresh', sessionLimiter, validate(z.object({ refreshToken: z.string() })), asyncHandler(refreshToken));

// Protected routes
router.get('/', auth, requireAdmin, asyncHandler(listUsers));
router.get('/verify', auth, asyncHandler(verifyAuth));
router.post('/logout', auth, asyncHandler(logout));
router.patch('/:id/access', auth, requireAdmin, validate(adminUserRoleSchema), asyncHandler(updateUserAccess));
router.delete('/:id', auth, requireAdmin, asyncHandler(deleteUserAccount));
router.put('/:id', auth, (req, res, next) => req.body?.currentPassword ? authLimiter(req, res, next) : next(), validate(updateUserSchema), asyncHandler(updateUser));

export { router as UsersRoutes };

