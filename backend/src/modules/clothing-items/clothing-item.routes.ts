
import { Router } from 'express';
import { ClothingItemController } from './clothing-item.controller.js';

const router = Router();

router.get('/', ClothingItemController.findAll);
router.get('/:id', ClothingItemController.findById);
router.post('/', ClothingItemController.create);
router.patch('/:id', ClothingItemController.update);
router.delete('/:id', ClothingItemController.delete);

export default router;
