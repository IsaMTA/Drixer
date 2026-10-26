import { ClothingItem, ClothingSeason, ClothingStyle } from '../../wardrobe/models/clothing-item.model';

export interface SavedOutfit {
  id: string;
  name: string;
  season: ClothingSeason | null;
  style: ClothingStyle | null;
  items: { outfitId: string; clothingItemId: string; position: number; clothingItem: ClothingItem }[];
  createdAt: string;
  updatedAt: string;
}

export interface SaveOutfitInput {
  name: string;
  clothingItemIds: string[];
  season: ClothingSeason | null;
  style: ClothingStyle | null;
}
