import { Router } from 'express';
import { OutfitService } from './outfit.service.js';
import { createOutfitSchema, outfitIdSchema, renameOutfitSchema } from './outfit.schema.js';

const router = Router();
// Express 5 forwards rejected async handlers to the shared error middleware.
router.get('/', async (_req, res) => { res.json(await OutfitService.findAll(res.locals.userId)); });
router.get('/:id', async (req, res) => {
  const { id } = outfitIdSchema.parse(req.params);
  res.json(await OutfitService.findById(id, res.locals.userId));
});
router.post('/', async (req, res) => {
  res.status(201).json(await OutfitService.create(createOutfitSchema.parse(req.body), res.locals.userId));
});
router.patch('/:id', async (req, res) => {
  const { id } = outfitIdSchema.parse(req.params);
  const { name } = renameOutfitSchema.parse(req.body);
  res.json(await OutfitService.rename(id, name, res.locals.userId));
});
router.delete('/:id', async (req, res) => {
  const { id } = outfitIdSchema.parse(req.params);
  await OutfitService.delete(id, res.locals.userId);
  res.status(204).send();
});
export default router;
