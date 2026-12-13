import type { Request, Response } from "express";
import mongoose from "mongoose";
import ShoppingDay, { sharedListId } from "../models/ShoppingPostModel.js";
import { AuthRequest } from "../middlewares/auth.js";
import { createError } from "../middlewares/errorHandler.js";
import { sendSuccess, sendCreated, sendUpdated, sendDeleted } from "../utils/apiResponse.js";
import { generateShoppingListFromDescription } from "../utils/aiShoppingAssistant.js";
import { isAiConfigured } from "../config/aiClient.js";
import { logger } from "../utils/logger.js";

/************************************ Get All Posts ************************************/
const getPosts = async (_req: Request, res: Response): Promise<void> => {
  // Unify legacy baskets at read time. No copying, deletion or renumbering of articles.
  const id = await sharedListId();
  const lists = await ShoppingDay.find().sort({ _id: 1 }).lean();
  const shoppingList = lists.flatMap(list => list.shoppingList);
  sendSuccess(res, { posts: [{ _id: id, name: "Courses", shoppingList }] }, "Courses chargées");
};

const addPost = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw createError("Utilisateur non authentifié", 401);
  const { title, count, unit, priorityColor } = req.body;
  const shoppingPost = { _id: new mongoose.Types.ObjectId(), user: req.user._id, username: req.user.name, title, count, unit, priorityColor };
  await ShoppingDay.updateOne({ _id: await sharedListId() }, { $push: { shoppingList: shoppingPost } });
  sendCreated(res, { shoppingPost }, "Article ajouté");
};

// Address the embedded item by ID, including items from a legacy basket.
function itemFilter(req: AuthRequest, checkOnly = false) {
  if (!req.user) throw createError("Utilisateur non authentifié", 401);
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw createError("ID incorrect", 400);
  const item = { _id: req.params.id, ...(!checkOnly && !req.user.isAdmin && { user: req.user._id }) };
  return { shoppingList: { $elemMatch: item } };
}

const deletePost = async (req: AuthRequest, res: Response): Promise<void> => {
  const result = await ShoppingDay.updateOne(itemFilter(req), { $pull: { shoppingList: { _id: req.params.id } } });
  if (!result.matchedCount) throw createError("Article introuvable ou suppression non autorisée", 403);
  sendDeleted(res, "Article supprimé");
};

const updatePost = async (req: AuthRequest, res: Response): Promise<void> => {
  const { title, count, unit, priorityColor } = req.body;
  const result = await ShoppingDay.updateOne(itemFilter(req), { $set: {
    "shoppingList.$.title": title, "shoppingList.$.count": count,
    "shoppingList.$.unit": unit ?? "", "shoppingList.$.priorityColor": priorityColor,
  } });
  if (!result.matchedCount) throw createError("Article introuvable ou modification non autorisée", 403);
  sendUpdated(res, undefined, "Article modifié");
};

export const clearCheckedPosts = async (_req: AuthRequest, res: Response) => {
  await ShoppingDay.updateMany({ "shoppingList.checked": true }, { $pull: { shoppingList: { checked: true } } });
  sendDeleted(res, "Articles achetés retirés");
};

const toggleCheckedPost = async (req: AuthRequest, res: Response): Promise<void> => {
  const result = await ShoppingDay.updateOne(itemFilter(req, true), { $set: { "shoppingList.$.checked": req.body.checked } });
  if (!result.matchedCount) throw createError("Article introuvable", 404);
  sendUpdated(res, undefined, "Article mis à jour");
};

/************************************ Generation IA de liste de courses ************************************/
const generateAiShoppingList = async (req: AuthRequest, res: Response): Promise<void> => {
  const { description } = req.body as { description: string };

  if (!isAiConfigured()) {
    throw createError("L'assistant IA n'est pas configure sur ce serveur", 503);
  }

  let items;

  try {
    items = await generateShoppingListFromDescription(description);
  } catch (error) {
    logger.error("Echec de la generation IA de liste de courses", { error });
    throw createError(
      "Impossible de generer la liste avec l'IA. Reessaie avec une description differente.",
      502
    );
  }

  sendSuccess(res, { items }, `${items.length} article(s) propose(s) par l'IA`);
};

export {
  getPosts,
  addPost,
  deletePost,
  updatePost,
  toggleCheckedPost,
  generateAiShoppingList,
};

