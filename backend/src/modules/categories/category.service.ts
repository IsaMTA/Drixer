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
  static async findAll() {
    return prisma.category.findMany({
      orderBy: { name: "asc" },
    });
  }

  static async findById(id: string) {
    const category = await prisma.category.findUnique({
      where: { id },
    });

    if (!category) {
      throw new CategoryError("Categoría no encontrada", 404);
    }

    return category;
  }

  static async validateUniqueName(name: string, excludeId?: string) {
    const existing = await prisma.category.findFirst({
      where: {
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

  static async create(data: CategoryInput) {
    await this.validateUniqueName(data.name);

    return prisma.category.create({
      data: {
        name: data.name,
        type: data.type,
      },
    });
  }

  static async update(id: string, data: CategoryInput) {
    await this.findById(id);
    await this.validateUniqueName(data.name, id);

    return prisma.category.update({
      where: { id },
      data: {
        name: data.name,
        type: data.type,
      },
    });
  }

  static async delete(id: string) {
    await this.findById(id);

    await prisma.category.delete({
      where: { id },
    });
  }
}
