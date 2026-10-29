import { Router } from 'express';
import { prisma } from '../../config/prisma.js';
import { rateLimit } from '../auth/auth.middleware.js';
import { runStylist, stylistRequestSchema, StylistError, type WardrobeReader } from './stylist.service.js';
import type { ClothingType } from '../../generated/prisma/client.js';

const router = Router();
const pending = new Set<string>();
const usage = new Map<string, {count: number; until: number}>();
router.post('/', rateLimit(30, 15 * 60_000), async (req, res) => {
  const input = stylistRequestSchema.parse(req.body);
  const userId = res.locals.userId as string;
  const now = Date.now();
  for (const [id, bucket] of usage) if (bucket.until <= now) usage.delete(id);
  const bucket = usage.get(userId) ?? {count: 0, until: now + 15 * 60_000};
  if (pending.has(userId) || pending.size >= 2 || bucket.count >= 10 || (!usage.has(userId) && usage.size >= 5000)) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({message: 'Hay solicitudes en curso o alcanzaste el límite temporal. Espera un momento.'}); return;
  }
  const select = {id: true, name: true, color: true, status: true, imageUrl: true, seasons: true, styles: true,
    category: {select: {name: true, type: true}}} as const;
  const wardrobe: WardrobeReader = {
    search: ({type, offset}) => prisma.clothingItem.findMany({
      where: {userId, status: 'CLEAN', id: {notIn: input.excludedIds}, ...(type ? {category: {type: type as ClothingType}} : {})},
      select, orderBy: [{name: 'asc'}, {id: 'asc'}], skip: offset, take: 60,
    }),
    byIds: ids => prisma.clothingItem.findMany({where: {userId, id: {in: ids}}, select}),
  };
  pending.add(userId); bucket.count++; usage.set(userId, bucket);
  try { res.json(await runStylist(input, wardrobe)); }
  catch (error) {
    if (error instanceof StylistError) {res.status(error.statusCode).json({message: error.message}); return;}
    throw error;
  } finally {pending.delete(userId);}
});
export default router;
