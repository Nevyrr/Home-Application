import { Priority } from "../shared/priority.js";
/**
 * Schemas de validation avec Zod
 */
import { z } from "zod";

/**
 * Validation de l'email
 */
export const emailSchema = z.string().email("Email invalide");

export const passwordSchema = z.string()
  .min(15, "Utilise au moins 15 caractères")
  .refine(value => Buffer.byteLength(value, "utf8") <= 72, "Mot de passe trop long (72 octets maximum)");

/**
 * Schema de validation pour l'inscription
 */
export const registerSchema = z.object({
  name: z.string().min(2, "Le nom doit contenir au moins 2 caracteres").max(50),
  email: emailSchema,
  password: passwordSchema,
  registrationCode: z.string().min(1, "Le code d'inscription est requis"),
});

/**
 * Schema de validation pour la connexion
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Le mot de passe est requis"),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Le token est requis"),
  password: passwordSchema,
});

/**
 * Schema de validation pour la mise a jour d'utilisateur
 */
export const updateUserSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  email: emailSchema.optional(),
  password: passwordSchema.optional(),
  currentPassword: z.string().min(1).max(1024).optional(),
  receiveEmail: z.boolean().optional(),
});

export const adminUserRoleSchema = z.object({
  role: z.enum(["admin", "writable", "readonly"]),
});

/**
 * Schema de validation pour les rappels
 */
export const reminderPostSchema = z.object({
  assignee: z.string().regex(/^[a-f0-9]{24}$/).nullable().optional(),
  title: z.string().trim().min(1, "Le titre est requis").max(200),
  body: z.string().optional().default(""),
  priorityColor: z.enum(Priority).default(Priority.Normal),
  status: z.enum(["todo", "doing", "done"]).default("todo"),
  dueDate: z.union([z.iso.date(), z.literal("")]).optional(),
  dueTime: z
    .union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide"), z.literal(""), z.null()])
    .optional(),
  amount: z.union([z.number().nonnegative("Le montant doit etre positif"), z.null()]).optional(),
  sortOrder: z.number().int().min(0).optional(),
  recurrence: z.enum(["none", "daily", "weekly", "monthly"]).default("none"),
  expectedUpdatedAt: z.iso.datetime().optional(),
}).refine((value) => value.recurrence === "none" || !!value.dueDate, {
  message: "Choisis une échéance pour une tâche récurrente", path: ["dueDate"],
});

export const reminderActionSchema = z.object({
  action: z.enum(["complete", "postpone"]),
  expectedUpdatedAt: z.iso.datetime(),
});

export const reminderReorderSchema = z.object({
  move: z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/),
    status: z.enum(["todo", "doing", "done"]),
    expectedUpdatedAt: z.iso.datetime().optional(),
  }).optional(),
  orderedIds: z.array(z.string().min(1, "L'identifiant est requis")).min(1, "Au moins une tache est requise"),
});

/**
 * Schema de validation pour les posts de shopping (creation)
 */
export const shoppingPostSchema = z.object({
  title: z.string().trim().min(1, "Le titre est requis"),
  count: z.number().positive("La quantité doit être positive"),
  unit: z.string().optional(),
  priorityColor: z.enum(Priority).default(Priority.Normal),
});

/**
 * Schema de validation pour l'assistant IA de liste de courses (description libre)
 */
export const aiDescriptionRequestSchema = z.object({
  description: z
    .string()
    .min(3, "Decris un peu plus ce dont tu as besoin")
    .max(1000, "Description trop longue (1000 caracteres maximum)"),
});

/**
 * Schema de validation pour cocher/decocher un article de course
 */
export const shoppingPostCheckSchema = z.object({
  checked: z.boolean(),
});

/**
 * Middleware de validation avec Zod
 */
export const validate = <T extends z.ZodTypeAny>(schema: T) => {
  return (req: any, _res: any, next: any): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      next(error);
    }
  };
};
