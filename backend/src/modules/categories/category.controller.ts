
import type { Request, Response, NextFunction } from "express";
import { CategoryService } from "./category.service.js";
import {
  categorySchema,
  categoryIdSchema,
} from "./category.schema.js";
import { CategoryError } from "./category.service.js";

export class CategoryController {
  static async findAll(
    _req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const categories = await CategoryService.findAll(res.locals.userId);
      res.json(categories);
    } catch (error) {
      next(error);
    }
  }

  static async findById(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const id = categoryIdSchema.parse(req.params.id);
      const category = await CategoryService.findById(id, res.locals.userId);
      res.json(category);
    } catch (error) {
      next(error);
    }
  }

  static async create(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const data = categorySchema.parse(req.body);
      const category = await CategoryService.create(data, res.locals.userId);

      res.status(201).json(category);
    } catch (error) {
      next(error);
    }
  }

  static async update(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const id = categoryIdSchema.parse(req.params.id);
      const data = categorySchema.parse(req.body);

      const category = await CategoryService.update(id, data, res.locals.userId);
      res.json(category);
    } catch (error) {
      next(error);
    }
  }

  static async delete(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const id = categoryIdSchema.parse(req.params.id);
      await CategoryService.delete(id, res.locals.userId);

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
