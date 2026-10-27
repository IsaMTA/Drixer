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

    await prisma.category.delete({
      where: { id, userId },
    });
  }
}
