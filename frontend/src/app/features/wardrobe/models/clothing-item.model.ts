export type ClothingStatus = 'CLEAN' | 'DIRTY' | 'WASHING';

export interface ClothingItem {
  id: string;
  name: string;
  category: string;
  color: string;
  imageUrl: string;
  status: ClothingStatus;
  seasons: string[];
  styles: string[];
}
