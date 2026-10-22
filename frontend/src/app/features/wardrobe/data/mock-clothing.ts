
import { ClothingItem } from '../models/clothing-item.model';

export const MOCK_CLOTHING: ClothingItem[] = [
  {
    id: '1',
    name: 'Playera blanca',
    category: 'Playeras',
    color: 'Blanco',
    imageUrl: 'https://placehold.co/400x500/f0eee9/333?text=Playera',
    status: 'CLEAN',
    seasons: ['SPRING', 'SUMMER'],
    styles: ['CASUAL']
  },
  {
    id: '2',
    name: 'Jeans azules',
    category: 'Pantalones',
    color: 'Azul',
    imageUrl: 'https://placehold.co/400x500/e7e9ee/333?text=Jeans',
    status: 'CLEAN',
    seasons: ['SPRING', 'AUTUMN', 'WINTER'],
    styles: ['CASUAL']
  },
  {
    id: '3',
    name: 'Chamarra negra',
    category: 'Chamarras',
    color: 'Negro',
    imageUrl: 'https://placehold.co/400x500/e5e5e5/333?text=Chamarra',
    status: 'WASHING',
    seasons: ['AUTUMN', 'WINTER'],
    styles: ['CASUAL', 'FORMAL']
  },
  {
    id: '4',
    name: 'Tenis blancos',
    category: 'Calzado',
    color: 'Blanco',
    imageUrl: 'https://placehold.co/400x500/f4f4f4/333?text=Tenis',
    status: 'CLEAN',
    seasons: ['SPRING', 'SUMMER', 'AUTUMN'],
    styles: ['CASUAL']
  }
];
