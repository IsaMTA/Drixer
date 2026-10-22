import { Injectable, computed, signal } from '@angular/core';
import { ClothingItem, ClothingStatus } from '../models/clothing-item.model';
import { MOCK_CLOTHING } from '../data/mock-clothing';

const STORAGE_KEY = 'mywardrobe_items';

@Injectable({
  providedIn: 'root',
})
export class Wardrobe {
  private readonly initialItems = this.loadItems();

  private readonly itemsState = signal<ClothingItem[]>(this.initialItems);

  readonly items = this.itemsState.asReadonly();

  readonly totalItems = computed(() => this.items().length);

  readonly availableItems = computed(() => this.items().filter((item) => item.status === 'CLEAN'));

  private loadItems(): ClothingItem[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);

      if (!stored) {
        return MOCK_CLOTHING;
      }

      const parsed: unknown = JSON.parse(stored);

      if (!Array.isArray(parsed)) {
        return MOCK_CLOTHING;
      }

      return parsed as ClothingItem[];
    } catch {
      return MOCK_CLOTHING;
    }
  }

  private persist(items: ClothingItem[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }

  addItem(item: ClothingItem): void {
    const updated = [...this.itemsState(), item];
    this.persist(updated);
    this.itemsState.set(updated);
  }

  updateStatus(id: string, status: ClothingStatus): void {
    const updated = this.itemsState().map((item) => (item.id === id ? { ...item, status } : item));

    this.persist(updated);
    this.itemsState.set(updated);
  }

  getItemById(id: string): ClothingItem | undefined {
    return this.items().find((item) => item.id === id);
  }

  updateItem(id: string, changes: Partial<ClothingItem>): void {
    const updated = this.itemsState().map((item) =>
      item.id === id ? { ...item, ...changes, id } : item,
    );

    this.persist(updated);
    this.itemsState.set(updated);
  }

  deleteItem(id: string): void {
    const updated = this.itemsState().filter((item) => item.id !== id);

    this.persist(updated);
    this.itemsState.set(updated);
  }

  renameCategory(oldName: string, newName: string): void {
    const updated = this.itemsState().map((item) =>
      item.category === oldName ? { ...item, category: newName } : item,
    );

    this.persist(updated);
    this.itemsState.set(updated);
  }
}
