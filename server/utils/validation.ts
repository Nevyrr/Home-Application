/**
 * Schemas de validation avec Zod
 */
import { z } from "zod";

/**
 * Validation de l'email
 */
export const emailSchema = z.string().email("Email invalide");

/**
 * Validation du mot de passe
 * Minimum 1 caractere
 */
export const passwordSchema = z.string().min(1, "Le mot de passe doit contenir au moins 1 caractere");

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
  receiveEmail: z.boolean().optional(),
});

export const adminUserRoleSchema = z.object({
  role: z.enum(["admin", "writable", "readonly"]),
});

/**
 * Schema de validation pour les rappels
 */
export const reminderPostSchema = z.object({
  title: z.string().trim().min(1, "Le titre est requis").max(200),
  body: z.string().optional().default(""),
  priorityColor: z.number().int().min(0).max(3, "Couleur de priorite invalide").default(0),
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
  orderedIds: z.array(z.string().min(1, "L'identifiant est requis")).min(1, "Au moins une tache est requise"),
});

/**
 * Schema de validation pour les posts de shopping (creation)
 */
export const shoppingPostSchema = z.object({
  shoppingListId: z.string().min(1, "L'ID de la liste est requis"),
  title: z.string().min(1, "Le titre est requis"),
  count: z.number().positive("La quantite doit etre positive"),
  unit: z.string().optional(),
  priorityColor: z.number().int().min(0).max(3, "Couleur de priorite invalide"),
});

/**
 * Schema de validation pour la mise a jour des posts de shopping (sans shoppingListId)
 */
export const shoppingPostUpdateSchema = z.object({
  title: z.string().min(1, "Le titre est requis"),
  count: z.number().positive("La quantite doit etre positive"),
  unit: z.string().optional(),
  priorityColor: z.number().int().min(0).max(3, "Couleur de priorite invalide"),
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
