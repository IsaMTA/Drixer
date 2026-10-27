import assert from 'node:assert/strict';
import { clothingFiltersSchema } from './clothing-item.schema.js';

async function verify() {
  process.env.DATABASE_URL = 'postgresql://unused:unused@localhost:5432/unused';
  const { prisma } = await import('../../config/prisma.js');
  const { ClothingItemService } = await import('./clothing-item.service.js');
  const filters = clothingFiltersSchema.parse({
    categoryIds: ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'],
    colors: ['Azul', 'Negro'], seasons: ['SUMMER', 'WINTER'], styles: 'CASUAL', status: 'CLEAN',
  });
  let query: any;
  prisma.clothingItem.findMany = (async (args: any) => { query = args; return []; }) as any;
  await ClothingItemService.findAll('current-user', filters);
  assert.deepEqual(query.where, {
    userId: 'current-user', categoryId: {in: filters.categoryIds}, status: 'CLEAN',
    color: {in: ['Azul', 'Negro']}, seasons: {hasSome: ['SUMMER', 'WINTER']}, styles: {hasSome: ['CASUAL']},
  });
  await ClothingItemService.findAll('current-user', clothingFiltersSchema.parse({}));
  assert.deepEqual(query.where, {userId: 'current-user'});
  for (const invalid of [{status: ['CLEAN', 'DIRTY']}, {seasons: 'UNKNOWN'}, {categoryIds: 'bad'}, {styles: ['CASUAL', 'invalid']}]) {
    assert.equal(clothingFiltersSchema.safeParse(invalid).success, false);
  }
  console.log('OK: filters validated, combined in database query, cleared, and scoped to current user.');
  await prisma.$disconnect();
}
void verify();
