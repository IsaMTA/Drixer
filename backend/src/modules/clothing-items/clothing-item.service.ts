
import { prisma } from '../../config/prisma.js';

import type {
  CreateClothingItemInput,
  UpdateClothingItemInput,
} from './clothing-item.schema.js';

export class ClothingItemError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'ClothingItemError';
  }
}

export class ClothingItemService {
  static async findAll() {
    return prisma.clothingItem.findMany({
      include: {
        category: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  static async findById(id: string) {
    const item = await prisma.clothingItem.findUnique({
      where: { id },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
      },
    });

    if (!item) {
      throw new ClothingItemError(
        'La prenda no existe.',
        404
      );
    }

    return item;
  }

  static async create(data: CreateClothingItemInput) {
    await this.ensureCategoryExists(data.categoryId);

    return prisma.clothingItem.create({
      data,
      include: {
        category: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
      },
    });
  }

  static async update(
    id: string,
    data: UpdateClothingItemInput
  ) {
    await this.findById(id);

    if (data.categoryId !== undefined) {
      await this.ensureCategoryExists(data.categoryId);
    }

    return prisma.clothingItem.update({
      where: { id },
      data,
      include: {
        category: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
      },
    });
  }

  static async delete(id: string) {
    await this.findById(id);

    const used = await prisma.outfitItem.count({ where: { clothingItemId: id } });
    if (used) {
      throw new ClothingItemError('La prenda pertenece a un outfit guardado. Elimina primero ese outfit.', 409);
    }

    await prisma.clothingItem.delete({
      where: { id },
    });
  }

  private static async ensureCategoryExists(
    categoryId: string
  ) {
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!category) {
      throw new ClothingItemError(
        'La categoría seleccionada no existe.',
        400
      );
    }
  }
}
