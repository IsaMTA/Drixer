import { Router } from 'express';
import { OutfitService } from './outfit.service.js';
import { createOutfitSchema, outfitIdSchema, renameOutfitSchema } from './outfit.schema.js';

const router = Router();
// Express 5 forwards rejected async handlers to the shared error middleware.
router.get('/', async (_req, res) => { res.json(await OutfitService.findAll()); });
router.get('/:id', async (req, res) => {
  const { id } = outfitIdSchema.parse(req.params);
  res.json(await OutfitService.findById(id));
});
router.post('/', async (req, res) => {
  res.status(201).json(await OutfitService.create(createOutfitSchema.parse(req.body)));
});
router.patch('/:id', async (req, res) => {
  const { id } = outfitIdSchema.parse(req.params);
  const { name } = renameOutfitSchema.parse(req.body);
  res.json(await OutfitService.rename(id, name));
});
router.delete('/:id', async (req, res) => {
  const { id } = outfitIdSchema.parse(req.params);
  await OutfitService.delete(id);
  res.status(204).send();
});
export default router;
