
export type ClothingType =
  | 'TOP'
  | 'BOTTOM'
  | 'OUTERWEAR'
  | 'FOOTWEAR'
  | 'ACCESSORY'
  | 'ONE_PIECE';

export interface ClothingCategory {
  id: string;
  name: string;
  type: ClothingType;
}

export const CLOTHING_TYPES: {
  value: ClothingType;
  label: string;
}[] = [
  { value: 'TOP', label: 'Prenda superior' },
  { value: 'BOTTOM', label: 'Prenda inferior' },
  { value: 'OUTERWEAR', label: 'Abrigo / Capa exterior' },
  { value: 'FOOTWEAR', label: 'Calzado' },
  { value: 'ACCESSORY', label: 'Accesorio' },
  { value: 'ONE_PIECE', label: 'Prenda completa' }
];

export interface CategoryWithCount extends ClothingCategory { count: number; }
export interface CategoryPage {
  items: CategoryWithCount[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
