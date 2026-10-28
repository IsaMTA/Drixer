
import { z } from "zod";

export const clothingTypeSchema = z.enum([
  "TOP",
  "BOTTOM",
  "OUTERWEAR",
  "FOOTWEAR",
  "ACCESSORY",
  "ONE_PIECE",
]);

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre es obligatorio")
    .max(60, "El nombre no puede superar 60 caracteres"),

  type: clothingTypeSchema,
}).strict();

export const categoryIdSchema = z.uuid();

export type CategoryInput = z.infer<typeof categorySchema>;

export const categoryListQuerySchema = z.object({
  page: z.string().regex(/^[1-9][0-9]*$/).transform(Number).pipe(z.number().int().max(1_000_000)).optional(),
  pageSize: z.string().regex(/^[1-9][0-9]*$/).transform(Number).pipe(z.number().int().max(48)).optional(),
}).strict();
