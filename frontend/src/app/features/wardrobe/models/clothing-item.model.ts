
export type ClothingStatus =
  | 'CLEAN'
  | 'DIRTY'
  | 'WASHING';

export type ClothingSeason =
  | 'SPRING'
  | 'SUMMER'
  | 'AUTUMN'
  | 'WINTER';

export type ClothingStyle =
  | 'CASUAL'
  | 'FORMAL'
  | 'SPORT';

export interface ClothingItemCategory {
  id: string;
  name: string;
  type:
    | 'TOP'
    | 'BOTTOM'
    | 'OUTERWEAR'
    | 'FOOTWEAR'
    | 'ACCESSORY'
    | 'ONE_PIECE';
}

export interface ClothingItem {
  id: string;
  name: string;
  categoryId: string;
  category: ClothingItemCategory;
  color: string;
  imageUrl: string | null;
  status: ClothingStatus;
  seasons: ClothingSeason[];
  styles: ClothingStyle[];
  createdAt: string;
  updatedAt: string;
}

export type ClothingItemInput = Pick<ClothingItem,
  'name' | 'categoryId' | 'color' | 'imageUrl' | 'status' | 'seasons' | 'styles'
>;

export type ClothingItemCreateInput = Omit<ClothingItemInput, 'categoryId'> & (
  {categoryId: string; newCategory?: never} |
  {categoryId?: never; newCategory: {name: string; type: ClothingItemCategory['type']}}
);

export interface ClothingFilters {
  categoryIds?: string[];
  status?: ClothingStatus;
  colors?: string[];
  seasons?: ClothingSeason[];
  styles?: ClothingStyle[];
}

export interface ClothingPage {
  items: ClothingItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
