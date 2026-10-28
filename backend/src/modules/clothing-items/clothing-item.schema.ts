
import { z } from 'zod';
import { categorySchema } from '../categories/category.schema.js';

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
    categoryId: z.uuid().optional(),
    newCategory: categorySchema.optional(),
    status: clothingStatusSchema.default('CLEAN'),
    seasons: z.array(clothingSeasonSchema).default([]),
    styles: z.array(clothingStyleSchema).default([]),
  }).refine(data => Boolean(data.categoryId) !== Boolean(data.newCategory), {
    message: 'Selecciona una categoría existente o confirma una nueva, no ambas.',
    path: ['categoryId'],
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

// Repeated query parameters permit multiple selections, while status stays singular.
const multiple = <T extends z.ZodType>(schema: T) => z.preprocess(
  value => value === undefined ? [] : Array.isArray(value) ? value : [value],
  z.array(schema).max(100),
);
export const clothingFiltersSchema = z.object({
  categoryIds: multiple(z.uuid()),
  status: clothingStatusSchema.optional(),
  colors: multiple(z.string().trim().min(1).max(60)),
  seasons: multiple(clothingSeasonSchema),
  styles: multiple(clothingStyleSchema),
}).strict();
export type ClothingFilters = z.infer<typeof clothingFiltersSchema>;

// Pagination is opt-in so existing consumers (outfit generator/category management) retain the full collection.
export const clothingListQuerySchema = clothingFiltersSchema.extend({
  page: z.string().regex(/^[1-9][0-9]*$/).transform(Number).pipe(z.number().int().max(1_000_000)).optional(),
  pageSize: z.string().regex(/^[1-9][0-9]*$/).transform(Number).pipe(z.number().int().max(48)).optional(),
});
