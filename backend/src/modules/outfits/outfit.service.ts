import { prisma } from '../../config/prisma.js';
import type { CreateOutfitInput } from './outfit.schema.js';

export class OutfitError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'OutfitError';
  }
}

const include = {
  items: {
    orderBy: { position: 'asc' as const },
    include: { clothingItem: { include: { category: true } } },
  },
};

export class OutfitService {
  static findAll(userId: string) {
    return prisma.outfit.findMany({ where: { userId }, include, orderBy: { createdAt: 'desc' } });
  }

  static async findById(id: string, userId: string) {
    const outfit = await prisma.outfit.findUnique({ where: { id, userId }, include });
    if (!outfit) throw new OutfitError('El outfit no existe.', 404);
    return outfit;
  }

  static async create(data: CreateOutfitInput, userId: string) {
    return prisma.$transaction(async tx => {
      const items = await tx.clothingItem.findMany({
        where: { userId, id: { in: data.clothingItemIds } }, include: { category: true },
      });
      if (items.length !== data.clothingItemIds.length) {
        throw new OutfitError('Una o más prendas ya no existen. Genera otra combinación.', 400);
      }
      if (items.some(item => item.status !== 'CLEAN')) {
        throw new OutfitError('Una prenda ya no está disponible. Actualiza el guardarropa y genera otra combinación.', 409);
      }
      if (items.some(item => (data.season && !item.seasons.includes(data.season))
        || (data.style && !item.styles.includes(data.style)))) {
        throw new OutfitError('Las prendas ya no coinciden con la temporada o el estilo. Genera otra combinación.', 409);
      }
      const count = (type: string) => items.filter(item => item.category.type === type).length;
      const validBase = (count('TOP') === 1 && count('BOTTOM') === 1 && count('ONE_PIECE') === 0)
        || (count('ONE_PIECE') === 1 && count('TOP') === 0 && count('BOTTOM') === 0);
      if (!validBase || count('FOOTWEAR') !== 1 || count('OUTERWEAR') > 1 || count('ACCESSORY') > 1) {
        throw new OutfitError('El outfit requiere una parte superior e inferior o una pieza completa, y un calzado.', 400);
      }
      return tx.outfit.create({
        data: {
          userId,
          name: data.name, season: data.season, style: data.style,
          items: { create: data.clothingItemIds.map((clothingItemId, position) => ({ clothingItemId, position })) },
        }, include,
      });
    });
  }

  static rename(id: string, name: string, userId: string) {
    return prisma.outfit.update({ where: { id, userId }, data: { name }, include });
  }

  static async delete(id: string, userId: string) {
    await prisma.outfit.delete({ where: { id, userId } });
  }
}
