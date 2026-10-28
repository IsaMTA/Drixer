
import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';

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

function clothingWhere(userId: string, filters?: ClothingFilters): Prisma.ClothingItemWhereInput {
  return {
        userId,
        ...(filters?.categoryIds.length ? { categoryId: { in: filters.categoryIds } } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.colors.length ? { color: { in: filters.colors } } : {}),
        ...(filters?.seasons.length ? { seasons: { hasSome: filters.seasons } } : {}),
        ...(filters?.styles.length ? { styles: { hasSome: filters.styles } } : {}),
      };
}

export class ClothingItemService {
  static async findAll(userId: string, filters?: ClothingFilters) {
    return prisma.clothingItem.findMany({
      where: clothingWhere(userId, filters),
      include: {
        category: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
      },
      orderBy: [{createdAt: 'desc'}, {id: 'desc'}],
    });
  }

  static async findPage(userId: string, filters: ClothingFilters, requestedPage: number, pageSize: number) {
    const where = clothingWhere(userId, filters);
    // Count, clamp and fetch from the same snapshot, including after deleting the last item on a page.
    return prisma.$transaction(async tx => {
      const total = await tx.clothingItem.count({where});
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(requestedPage, totalPages);
      const items = await tx.clothingItem.findMany({
        where, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: [{createdAt: 'desc'}, {id: 'desc'}],
        include: {category: {select: {id: true, name: true, type: true}}},
      });
      return {items, total, page, pageSize, totalPages};
    }, {isolationLevel: 'RepeatableRead'});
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
    const {newCategory, categoryId, ...values} = data;
    // Category creation and garment insertion either both succeed or both roll back.
    return prisma.$transaction(async tx => {
      let category;
      if (newCategory) {
        const name = newCategory.name.trim().replace(/\s+/g, ' ');
        category = await tx.category.findFirst({where: {userId, name: {equals: name, mode: 'insensitive'}}});
        if (category && category.type !== newCategory.type) {
          throw new ClothingItemError('Ya existe una categoría con ese nombre y otro tipo. Selecciona otra categoría.', 409);
        }
        category ??= await tx.category.create({data: {userId, name, type: newCategory.type}});
      } else {
        category = await tx.category.findFirst({where: {id: categoryId, userId}});
      }
      if (!category) throw new ClothingItemError('La categoría seleccionada no existe.', 400);
      return tx.clothingItem.create({
        data: {...values, userId, categoryId: category.id},
        include: {category: {select: {id: true, name: true, type: true}}},
      });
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
