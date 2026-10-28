
import type { Request, Response, NextFunction } from 'express';

import { ClothingItemService } from './clothing-item.service.js';

import {
  clothingListQuerySchema,
  createClothingItemSchema,
  updateClothingItemSchema,
  clothingItemIdSchema,
} from './clothing-item.schema.js';

export class ClothingItemController {
  static async findAll(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const {page, pageSize, ...filters} = clothingListQuerySchema.parse(req.query);
      const items = page !== undefined || pageSize !== undefined
        ? await ClothingItemService.findPage(res.locals.userId, filters, page ?? 1, pageSize ?? 12)
        : await ClothingItemService.findAll(res.locals.userId, filters);

      res.status(200).json(items);
    } catch (error) {
      next(error);
    }
  }

  static async findById(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { id } = clothingItemIdSchema.parse(req.params);

      const item = await ClothingItemService.findById(id, res.locals.userId);

      res.status(200).json(item);
    } catch (error) {
      next(error);
    }
  }

  static async create(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = createClothingItemSchema.parse(req.body);

      const item = await ClothingItemService.create(data, res.locals.userId);

      res.status(201).json(item);
    } catch (error) {
      next(error);
    }
  }

  static async update(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { id } = clothingItemIdSchema.parse(req.params);
      const data = updateClothingItemSchema.parse(req.body);

      const item = await ClothingItemService.update(id, data, res.locals.userId);

      res.status(200).json(item);
    } catch (error) {
      next(error);
    }
  }

  static async delete(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { id } = clothingItemIdSchema.parse(req.params);

      await ClothingItemService.delete(id, res.locals.userId);

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
