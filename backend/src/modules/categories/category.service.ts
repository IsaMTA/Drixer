import { prisma } from "../../config/prisma.js";
import type { CategoryInput } from "./category.schema.js";

export class CategoryError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "CategoryError";
  }
}

export class CategoryService {
  static async findAll(userId: string) {
    return prisma.category.findMany({
      where: { userId },
      orderBy: { name: "asc" },
    });
  }

  static async findPage(userId: string, requestedPage: number, pageSize: number) {
    return prisma.$transaction(async tx => {
      const total = await tx.category.count({where: {userId}});
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(requestedPage, totalPages);
      const categories = await tx.category.findMany({
        where: {userId}, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: [{name: 'asc'}, {id: 'asc'}],
        include: {_count: {select: {items: {where: {userId}}}}},
      });
      const items = categories.map(({_count, ...category}) => ({...category, count: _count.items}));
      return {items, total, page, pageSize, totalPages};
    }, {isolationLevel: 'RepeatableRead'});
  }

  static async findById(id: string, userId: string) {
    const category = await prisma.category.findUnique({
      where: { id, userId },
    });

    if (!category) {
      throw new CategoryError("Categoría no encontrada", 404);
    }

    return category;
  }

  static async validateUniqueName(name: string, userId: string, excludeId?: string) {
    const existing = await prisma.category.findFirst({
      where: {
        userId,
        name: {
          equals: name,
          mode: "insensitive",
        },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });

    if (existing) {
      throw new CategoryError("Ya existe una categoría con ese nombre", 409);
    }
  }

  static async create(data: CategoryInput, userId: string) {
    await this.validateUniqueName(data.name, userId);

    return prisma.category.create({
      data: {
        userId,
        name: data.name,
        type: data.type,
      },
    });
  }

  static async update(id: string, data: CategoryInput, userId: string) {
    await this.findById(id, userId);
    await this.validateUniqueName(data.name, userId, id);

    return prisma.category.update({
      where: { id, userId },
      data: {
        userId,
        name: data.name,
        type: data.type,
      },
    });
  }

  static async delete(id: string, userId: string) {
    await this.findById(id, userId);
    if (await prisma.clothingItem.count({where: {categoryId: id, userId}})) {
      throw new CategoryError('No puedes eliminar una categoría que contiene prendas.', 409);
    }

    await prisma.category.delete({
      where: { id, userId },
    });
  }
}
