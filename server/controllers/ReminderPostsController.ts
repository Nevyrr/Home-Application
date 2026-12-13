import type { Response } from "express";
import mongoose from "mongoose";
import cron from "node-cron";
import ReminderPost from "../models/ReminderPostModel.js";
import User from "../models/UserModel.js";
import { AuthRequest } from "../middlewares/auth.js";
import { createError } from "../middlewares/errorHandler.js";
import { sendSuccess, sendCreated, sendUpdated, sendDeleted } from "../utils/apiResponse.js";
import { sendReminderEmails } from "../utils/reminderEmails.js";
import { logger } from "../utils/logger.js";
import { env } from "../config/env.js";
import { completionUpdate, householdDay } from "../utils/taskRecurrence.js";

/**
 * Envoie un email pour chaque tâche arrivée à échéance et non terminée,
 * une seule fois par tache (dueDateNotifiedAt sert de garde-fou).
 */
cron.schedule("0 8 * * *", async () => {
  try {
    const endOfToday = householdDay(new Date(), env.REMINDER_TIME_ZONE);
    endOfToday.setUTCHours(23, 59, 59, 999);

    const duePosts = await ReminderPost.find({
      dueDate: { $ne: null, $lte: endOfToday },
      dueDateNotifiedAt: null,
      status: { $ne: "done" },
    });

    for (const post of duePosts) {
      const amountLabel = typeof post.amount === "number" ? `${post.amount.toFixed(2)} €` : "";
      const dueDateLabel = post.dueDate ? post.dueDate.toLocaleDateString("fr-FR") : "";

      const delivery = await sendReminderEmails(
        `Echeance : ${post.title}`,
        [
          `Le rappel "${post.title}"${amountLabel ? ` (${amountLabel})` : ""} arrive a echeance le ${dueDateLabel}.`,
          post.body ? `Notes : ${post.body}` : "",
        ]
          .filter(Boolean)
          .join("\n")
      );

      if (delivery.sent > 0) {
        // Never stamp a newly postponed or completed occurrence with an old email delivery.
        await ReminderPost.updateOne({ _id: post._id, dueDate: post.dueDate, dueDateNotifiedAt: null }, { $set: { dueDateNotifiedAt: new Date() } });
      }
    }
  } catch (error) {
    logger.error("Echec du job cron des echeances de rappels", { error });
  }
}, { timezone: env.REMINDER_TIME_ZONE });

/************************************ Get All Posts ************************************/
const getPosts = async (_req: AuthRequest, res: Response): Promise<void> => {
  const [posts, accounts] = await Promise.all([
    ReminderPost.find().sort({ sortOrder: 1, createdAt: 1, _id: 1 }),
    User.find().select("name").sort({ name: 1 }).lean(),
  ]);
  sendSuccess(res, { posts, accounts }, "Rappels recuperes avec succes");
};

/************************************ Create New ReminderPost ************************************/
async function checkAssignee(id?: string | null) {
  if (id && !await User.exists({ _id: id })) throw createError("Ce compte n’existe plus.", 400);
}

const addPost = async (req: AuthRequest, res: Response): Promise<void> => {
  const { title, body, priorityColor = 0, status, dueDate, dueTime, amount, recurrence } = req.body;

  if (!req.user) {
    throw createError("Utilisateur non authentifie", 401);
  }

  const user = await User.findById(req.user._id);

  if (!user) {
    throw createError("Utilisateur non trouve", 404);
  }

  await checkAssignee(req.body.assignee);
  const lastPost = await ReminderPost.findOne().sort({ sortOrder: "desc" });
  const sortOrder = (lastPost?.sortOrder ?? -1) + 1;

  const post = await ReminderPost.create({
    user: user._id,
    username: user.name,
    assignee: req.body.assignee,
    title,
    body,
    priorityColor,
    status,
    dueDate: dueDate ? new Date(dueDate) : null,
    dueTime: dueTime || null,
    amount: amount ?? null,
    recurrence,
    recurrenceDay: recurrence === "monthly" && dueDate ? new Date(dueDate).getUTCDate() : null,
    sortOrder,
  });

  sendCreated(res, { post }, `Rappel "${title}" cree avec succes`);
};

/************************************ Delete ReminderPost ************************************/
const deletePost = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw createError("ID incorrect", 400);
  }

  const post = await ReminderPost.findById(req.params.id);
  if (!post) {
    throw createError("Rappel non trouve", 404);
  }

  if (!req.user) {
    throw createError("Utilisateur non authentifie", 401);
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    throw createError("Utilisateur non trouve", 404);
  }

  if (!post.user.equals(user._id) && !user.isAdmin) {
    throw createError("Vous n'etes pas autorise a supprimer ce rappel", 403);
  }

  await post.deleteOne();
  sendDeleted(res, `Rappel "${post.title}" supprime avec succes`);
};

/************************************ Update ReminderPost ************************************/
const updatePost = async (req: AuthRequest, res: Response): Promise<void> => {
  const { title, body, priorityColor = 0, status, dueDate, dueTime, amount, sortOrder, recurrence, expectedUpdatedAt } = req.body;

  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw createError("ID incorrect", 400);
  }

  if (!req.user) {
    throw createError("Utilisateur non authentifie", 401);
  }

  const post = await ReminderPost.findById(req.params.id);
  if (!post) {
    throw createError("Rappel non trouve", 404);
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    throw createError("Utilisateur non trouve", 404);
  }

  if (!post.user.equals(user._id) && !user.isAdmin) {
    throw createError("Vous n'etes pas autorise a modifier ce rappel", 403);
  }

  const nextDueDate = dueDate ? new Date(dueDate) : null;
  const dueDateChanged =
    (post.dueDate ? post.dueDate.getTime() : null) !== (nextDueDate ? nextDueDate.getTime() : null);
  const recurrenceDay = recurrence === "monthly" && nextDueDate
    ? (dueDateChanged || post.recurrence !== recurrence ? nextDueDate.getUTCDate() : post.recurrenceDay ?? nextDueDate.getUTCDate()) : null;

  await checkAssignee(req.body.assignee);
  const fields = {
    ...(req.body.assignee !== undefined && { assignee: req.body.assignee }),
    title,
    body,
    priorityColor,
    status,
    dueDate: nextDueDate,
    dueTime: dueTime || null,
    amount: amount ?? null,
    sortOrder: sortOrder ?? post.sortOrder,
    recurrence,
    recurrenceDay,
    // Une echeance modifiee doit pouvoir redeclencher un email, meme si l'ancienne date avait deja notifie
    ...(dueDateChanged ? { dueDateNotifiedAt: null } : {}),
  };
  const completion = status === "done" && post.status !== "done"
    ? completionUpdate({ status: post.status, dueDate: nextDueDate, recurrence, recurrenceDay }, new Date(), env.REMINDER_TIME_ZONE) : null;
  const updatedPost = await ReminderPost.findOneAndUpdate(
    { _id: post._id, updatedAt: expectedUpdatedAt ? new Date(expectedUpdatedAt) : post.updatedAt },
    { $set: { ...fields, ...completion?.$set }, ...(completion?.$push ? { $push: completion.$push } : {}) },
    { returnDocument: "after", runValidators: true }
  );
  if (!updatedPost) throw createError("Cette tâche a changé sur un autre appareil. Actualise puis réessaie.", 409);
  sendUpdated(res, { post: updatedPost }, `Rappel "${title}" mis a jour avec succes`);
};

const actOnPost = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw createError("ID incorrect", 400);
  const post = await ReminderPost.findById(req.params.id);
  if (!post) throw createError("Tâche introuvable", 404);
  if (!req.user || (!post.user.equals(req.user._id) && !req.user.isAdmin)) {
    throw createError("Vous n'êtes pas autorisé à modifier cette tâche", 403);
  }
  const { action, expectedUpdatedAt } = req.body;
  if (post.status === "done") throw createError("Cette tâche est déjà terminée", 409);
  // Compare the version shown to the user, so a double tap cannot complete two occurrences.
  const update = action === "complete" ? completionUpdate(post, new Date(), env.REMINDER_TIME_ZONE) : {
    $set: {
      dueDate: tomorrowInHousehold(), dueDateNotifiedAt: null,
    },
  };
  const updated = await ReminderPost.findOneAndUpdate(
    { _id: post._id, updatedAt: new Date(expectedUpdatedAt) }, update, { returnDocument: "after", runValidators: true }
  );
  if (!updated) throw createError("Cette tâche a changé. Actualise puis réessaie.", 409);
  sendUpdated(res, { post: updated }, action === "complete"
    ? (updated.status === "todo" ? "Passage enregistré, prochaine échéance planifiée" : "Tâche terminée")
    : "Tâche reportée à demain");
};

const tomorrowInHousehold = (): Date => {
  const today = householdDay(new Date(), env.REMINDER_TIME_ZONE);
  today.setUTCDate(today.getUTCDate() + 1);
  return today;
};

const reorderPosts = async (req: AuthRequest, res: Response): Promise<void> => {
  const { orderedIds } = req.body as { orderedIds: string[] };

  if (!req.user) {
    throw createError("Utilisateur non authentifie", 401);
  }

  const uniqueIds = [...new Set(orderedIds)];

  if (uniqueIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    throw createError("Un ou plusieurs identifiants sont invalides", 400);
  }

  const { move } = req.body;
  if (move) {
    const post = await ReminderPost.findById(move.id);
    if (!post || !uniqueIds.includes(move.id)) throw createError("Tâche introuvable", 404);
    if (!req.user.isAdmin && !post.user.equals(req.user._id) && !post.assignee?.equals(req.user._id)) {
      throw createError("Déplacement non autorisé", 403);
    }
    const completion = move.status === "done" && post.status !== "done"
      ? completionUpdate(post, new Date(), env.REMINDER_TIME_ZONE) : null;
    // Save the new column and position together, without rewriting the task details.
    const result = await ReminderPost.updateOne(
      { _id: post._id, updatedAt: move.expectedUpdatedAt ? new Date(move.expectedUpdatedAt) : post.updatedAt },
      {
        $set: { status: move.status, sortOrder: uniqueIds.indexOf(move.id), ...completion?.$set },
        ...(completion?.$push && { $push: completion.$push }),
      }
    );
    if (!result.matchedCount) throw createError("Cette tâche a changé sur un autre appareil.", 409);
  }

  const changes = uniqueIds.flatMap((id, index) => id === move?.id ? [] : [{
    updateOne: {
      filter: { _id: id, sortOrder: { $ne: index } },
      update: { $set: { sortOrder: index } },
    },
  }]);
  if (changes.length) await ReminderPost.bulkWrite(changes);

  sendUpdated(res, undefined, "Ordre des taches mis a jour");
};

export { getPosts, addPost, deletePost, updatePost, reorderPosts, actOnPost };
