import { ClothingItem, ClothingSeason, ClothingStyle } from '../../wardrobe/models/clothing-item.model';
import { createOutfitPlan, nextOutfitIndex, OutfitPreferences } from './outfit-generator.utils';

const preferences: OutfitPreferences = { season: '', style: '', outerwear: false, accessory: false };
function garment(id: string, type: ClothingItem['category']['type'], changes: Partial<ClothingItem> = {}): ClothingItem {
  return { id, name: id, categoryId: type, category: { id: type, name: type, type }, color: 'Azul',
    imageUrl: null, status: 'CLEAN', seasons: ['SUMMER'], styles: ['CASUAL'], createdAt: '', updatedAt: '', ...changes };
}
const basics = [garment('top', 'TOP'), garment('bottom', 'BOTTOM'), garment('shoes', 'FOOTWEAR')];

describe('Outfit combinations', () => {
  it('combines a top and bottom with footwear', () => {
    const plan = createOutfitPlan(basics, preferences);
    expect(plan.count).toBe(1);
    expect(plan.at(0).map(item => item.id)).toEqual(['top', 'bottom', 'shoes']);
  });

  it('uses one-piece garments as an alternative to separates', () => {
    const plan = createOutfitPlan([...basics, garment('dress', 'ONE_PIECE')], preferences);
    expect(plan.count).toBe(2);
    expect(plan.at(1).map(item => item.id)).toEqual(['dress', 'shoes']);
  });

  it('excludes dirty and washing garments', () => {
    const plan = createOutfitPlan([basics[0], basics[1], garment('shoes', 'FOOTWEAR', {status: 'DIRTY'}),
      garment('other-shoes', 'FOOTWEAR', {status: 'WASHING'})], preferences);
    expect(plan.count).toBe(0);
    expect(plan.missing).toContain('calzado');
    expect(plan.at(0)).toEqual([]);
  });

  it.each([
    [{ season: 'WINTER' as ClothingSeason }, { seasons: ['WINTER'] as ClothingSeason[] }],
    [{ style: 'FORMAL' as ClothingStyle }, { styles: ['FORMAL'] as ClothingStyle[] }],
  ])('requires every garment to match the selected filters', (filter, tags) => {
    const plan = createOutfitPlan([...basics, garment('winter-top', 'TOP', tags)], {...preferences, ...filter});
    expect(plan.count).toBe(0);
    expect(plan.eligibleCount).toBe(1);
  });

  it('includes requested layers and accessories without duplicate combinations', () => {
    const items = [...basics, garment('top2','TOP'), garment('dress','ONE_PIECE'),
      garment('shoe2','FOOTWEAR'), garment('coat','OUTERWEAR'), garment('watch','ACCESSORY'), garment('hat','ACCESSORY')];
    const plan = createOutfitPlan(items, {...preferences, outerwear: true, accessory: true});
    expect(plan.count).toBe(12);
    const results = Array.from({length: plan.count}, (_, index) => plan.at(index));
    expect(new Set(results.map(items => items.map(item => item.id).sort().join(','))).size).toBe(12);
    for (const result of results) {
      expect(result.filter(item => item.category.type === 'OUTERWEAR').length).toBe(1);
      expect(result.filter(item => item.category.type === 'ACCESSORY').length).toBe(1);
      expect(new Set(result.map(item => item.id)).size).toBe(result.length);
    }
  });

  it('explains missing optional pieces when requested', () => {
    const plan = createOutfitPlan(basics, {...preferences, outerwear: true, accessory: true});
    expect(plan.count).toBe(0);
    expect(plan.missing).toEqual(['un abrigo o una chamarra', 'un accesorio']);
  });

  it('handles empty wardrobes and rejects invalid indexes', () => {
    expect(createOutfitPlan([], preferences).count).toBe(0);
    const plan = createOutfitPlan(basics, preferences);
    for (const index of [-1, 1, 0.5]) expect(plan.at(index)).toEqual([]);
  });

  it('avoids immediately repeating a combination when another is available', () => {
    expect(nextOutfitIndex(0, null)).toBeNull();
    expect(nextOutfitIndex(1, 0)).toBe(0);
    expect(nextOutfitIndex(3, 1, () => 0)).toBe(0);
    expect(nextOutfitIndex(3, 1, () => 0.99)).toBe(2);
    expect(nextOutfitIndex(3, null, () => 0.99)).toBe(2);
  });
});
