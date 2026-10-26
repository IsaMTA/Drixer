import { z } from 'zod';

const name = z.string().trim().min(1).max(80);
export const outfitIdSchema = z.object({ id: z.uuid() });
export const createOutfitSchema = z.object({
  name,
  clothingItemIds: z.array(z.uuid()).min(2).max(5).refine(ids => new Set(ids).size === ids.length, {
    message: 'No repitas prendas dentro del outfit.',
  }),
  season: z.enum(['SPRING', 'SUMMER', 'AUTUMN', 'WINTER']).nullable().optional(),
  style: z.enum(['CASUAL', 'FORMAL', 'SPORT']).nullable().optional(),
}).strict();
export const renameOutfitSchema = z.object({ name }).strict();
export type CreateOutfitInput = z.infer<typeof createOutfitSchema>;
