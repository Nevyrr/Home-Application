import express from "express";
import {
  getPosts,
  addPost,
  deletePost,
  updatePost,
  toggleCheckedPost,
  clearCheckedPosts,
  generateAiShoppingList,
} from "../controllers/ShoppingPostsController.js";
import auth from "../middlewares/auth.js";
import { requireWritable } from "../middlewares/access.js";
import { aiLimiter } from "../middlewares/aiRateLimit.js";
import { validate } from "../utils/validation.js";
import { shoppingPostSchema, shoppingPostCheckSchema, aiDescriptionRequestSchema } from "../utils/validation.js";
import { asyncHandler } from "../middlewares/errorHandler.js";

// Creating an instance of Express router
const router = express.Router();

router.get("/", auth, asyncHandler(getPosts));
router.post("/", auth, requireWritable, validate(shoppingPostSchema), asyncHandler(addPost));
router.delete("/checked", auth, requireWritable, asyncHandler(clearCheckedPosts));
router.delete("/:id", auth, requireWritable, asyncHandler(deletePost));
router.put("/:id", auth, requireWritable, validate(shoppingPostSchema), asyncHandler(updatePost));
router.patch("/:id/check", auth, requireWritable, validate(shoppingPostCheckSchema), asyncHandler(toggleCheckedPost));
router.post(
  "/ai-generate",
  auth,
  requireWritable,
  aiLimiter,
  validate(aiDescriptionRequestSchema),
  asyncHandler(generateAiShoppingList)
);

export { router as ShoppingPostsRoutes };
