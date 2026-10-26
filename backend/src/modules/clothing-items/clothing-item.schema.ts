
import { z } from 'zod';

const clothingStatusSchema = z.enum([
  'CLEAN',
  'DIRTY',
  'WASHING',
]);

const clothingSeasonSchema = z.enum([
  'SPRING',
  'SUMMER',
  'AUTUMN',
  'WINTER',
]);

const clothingStyleSchema = z.enum([
  'CASUAL',
  'FORMAL',
  'SPORT',
]);

// Esquema base sin valores predeterminados.
// Se utiliza para las actualizaciones parciales.
const clothingItemBaseSchema = z.object({
  name: z.string().trim().min(1).max(100),

  categoryId: z.uuid(),

  color: z.string().trim().min(1).max(60),

  imageUrl: z.string().nullable().optional(),

  status: clothingStatusSchema,

  seasons: z.array(clothingSeasonSchema),

  styles: z.array(clothingStyleSchema),
}).strict();

// POST: permite omitir algunos campos y aplicar defaults.
export const createClothingItemSchema =
  clothingItemBaseSchema.extend({
    status: clothingStatusSchema.default('CLEAN'),
    seasons: z.array(clothingSeasonSchema).default([]),
    styles: z.array(clothingStyleSchema).default([]),
  });

// PATCH: únicamente valida los campos enviados.
export const updateClothingItemSchema =
  clothingItemBaseSchema
    .partial()
    .refine(
      data => Object.keys(data).length > 0,
      {
        message: 'Debes proporcionar al menos un campo.',
      }
    );

export const clothingItemIdSchema = z.object({
  id: z.uuid(),
});

export type CreateClothingItemInput = z.infer<
  typeof createClothingItemSchema
>;

export type UpdateClothingItemInput = z.infer<
  typeof updateClothingItemSchema
>;
