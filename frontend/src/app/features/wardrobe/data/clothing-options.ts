import { ClothingSeason, ClothingStyle } from '../models/clothing-item.model';

export const CATEGORIES = [
  'Playeras',
  'Camisas',
  'Blusas',
  'Pantalones',
  'Jeans',
  'Shorts',
  'Faldas',
  'Vestidos',
  'Suéteres',
  'Chamarras',
  'Calzado',
  'Accesorios'
];

export const COLORS = [
  'Blanco',
  'Negro',
  'Gris',
  'Azul',
  'Rojo',
  'Verde',
  'Amarillo',
  'Beige',
  'Café',
  'Rosa',
  'Morado',
  'Naranja'
];

export const SEASONS: { value: ClothingSeason; label: string }[] = [
  { value: 'SPRING', label: 'Primavera' },
  { value: 'SUMMER', label: 'Verano' },
  { value: 'AUTUMN', label: 'Otoño' },
  { value: 'WINTER', label: 'Invierno' }
];

export const STYLES: { value: ClothingStyle; label: string }[] = [
  { value: 'CASUAL', label: 'Casual' },
  { value: 'FORMAL', label: 'Formal' },
  { value: 'SPORT', label: 'Deportivo' }
];
