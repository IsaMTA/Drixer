import { ClothingItem, ClothingSeason, ClothingStyle } from '../../wardrobe/models/clothing-item.model';

export interface OutfitPreferences {
  season: ClothingSeason | '';
  style: ClothingStyle | '';
  outerwear: boolean;
  accessory: boolean;
}

export function createOutfitPlan(items: ClothingItem[], preferences: OutfitPreferences) {
  const eligible = items.filter(item => item.status === 'CLEAN'
    && (!preferences.season || item.seasons.includes(preferences.season))
    && (!preferences.style || item.styles.includes(preferences.style)));
  const byType = (type: ClothingItem['category']['type']) => eligible.filter(item => item.category.type === type);
  const tops = byType('TOP');
  const bottoms = byType('BOTTOM');
  const onePieces = byType('ONE_PIECE');
  const shoes = byType('FOOTWEAR');
  const outerwear = preferences.outerwear ? byType('OUTERWEAR') : [];
  const accessories = preferences.accessory ? byType('ACCESSORY') : [];
  const missing: string[] = [];
  const separatesCount = tops.length * bottoms.length;
  const basesCount = separatesCount + onePieces.length;
  if (!basesCount) missing.push('una parte superior y una inferior, o una prenda de una pieza');
  if (!shoes.length) missing.push('calzado');
  if (preferences.outerwear && !outerwear.length) missing.push('un abrigo o una chamarra');
  if (preferences.accessory && !accessories.length) missing.push('un accesorio');
  const count = missing.length ? 0 : basesCount * shoes.length
    * (preferences.outerwear ? outerwear.length : 1)
    * (preferences.accessory ? accessories.length : 1);

  // Decode one combination without building the full Cartesian product in memory.
  function at(index: number): ClothingItem[] {
    if (!Number.isInteger(index) || index < 0 || index >= count) return [];
    const take = (length: number) => {
      const offset = index % length;
      index = Math.floor(index / length);
      return offset;
    };
    const accessory = preferences.accessory ? accessories[take(accessories.length)] : null;
    const coat = preferences.outerwear ? outerwear[take(outerwear.length)] : null;
    const shoe = shoes[take(shoes.length)];
    const base = index < separatesCount
      ? [tops[Math.floor(index / bottoms.length)], bottoms[index % bottoms.length]]
      : [onePieces[index - separatesCount]];
    return [...base, shoe, ...(coat ? [coat] : []), ...(accessory ? [accessory] : [])];
  }
  return { count, eligibleCount: eligible.length, missing, at };
}

export function nextOutfitIndex(count: number, previous: number | null, random = Math.random): number | null {
  if (count < 1) return null;
  if (count === 1) return 0;
  if (previous === null || previous >= count) return Math.floor(random() * count);
  const index = Math.floor(random() * (count - 1));
  return index >= previous ? index + 1 : index;
}
