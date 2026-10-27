
import { prisma } from '../../config/prisma.js';

import type {
  ClothingFilters,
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
  static async findAll(userId: string, filters?: ClothingFilters) {
    return prisma.clothingItem.findMany({
      where: {
        userId,
        ...(filters?.categoryIds.length ? { categoryId: { in: filters.categoryIds } } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.colors.length ? { color: { in: filters.colors } } : {}),
        ...(filters?.seasons.length ? { seasons: { hasSome: filters.seasons } } : {}),
        ...(filters?.styles.length ? { styles: { hasSome: filters.styles } } : {}),
      },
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

  static async findById(id: string, userId: string) {
    const item = await prisma.clothingItem.findUnique({
      where: { id, userId },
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

  static async create(data: CreateClothingItemInput, userId: string) {
    await this.ensureCategoryExists(data.categoryId, userId);

    return prisma.clothingItem.create({
      data: { ...data, userId },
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
    data: UpdateClothingItemInput,
    userId: string
  ) {
    await this.findById(id, userId);

    if (data.categoryId !== undefined) {
      await this.ensureCategoryExists(data.categoryId, userId);
    }

    return prisma.clothingItem.update({
      where: { id, userId },
      data: { ...data, userId },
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

  static async delete(id: string, userId: string) {
    await this.findById(id, userId);

    const used = await prisma.outfitItem.count({ where: { clothingItemId: id } });
    if (used) {
      throw new ClothingItemError('La prenda pertenece a un outfit guardado. Elimina primero ese outfit.', 409);
    }

    await prisma.clothingItem.delete({
      where: { id, userId },
    });
  }

  private static async ensureCategoryExists(
    categoryId: string,
    userId: string
  ) {
    const category = await prisma.category.findUnique({
      where: { id: categoryId, userId },
    });

    if (!category) {
      throw new ClothingItemError(
        'La categoría seleccionada no existe.',
        400
      );
    }
  }
}
