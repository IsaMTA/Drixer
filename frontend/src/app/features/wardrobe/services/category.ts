import { Injectable, signal } from '@angular/core';
import { ClothingCategory, ClothingType } from '../models/clothing-category.model';
import { DEFAULT_CATEGORIES } from '../data/default-categories';
import { normalizeCategoryName } from '../utils/category.utils';

const STORAGE_KEY = 'mywardrobe_categories';

@Injectable({
  providedIn: 'root',
})
export class Category {
  private readonly categoriesState = signal<ClothingCategory[]>(this.loadCategories());

  readonly categories = this.categoriesState.asReadonly();

  private loadCategories(): ClothingCategory[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);

      if (!stored) {
        return [...DEFAULT_CATEGORIES];
      }

      const parsed: unknown = JSON.parse(stored);

      return Array.isArray(parsed) ? (parsed as ClothingCategory[]) : [...DEFAULT_CATEGORIES];
    } catch {
      return [...DEFAULT_CATEGORIES];
    }
  }

  private persist(categories: ClothingCategory[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
  }

  addCategory(name: string, type: ClothingType): void {
    const normalizedName = name.trim();

    if (!normalizedName) {
      throw new Error('El nombre es obligatorio.');
    }

    if (this.exists(normalizedName)) {
      throw new Error('Ya existe una categoría con ese nombre.');
    }

    const category: ClothingCategory = {
      id: crypto.randomUUID(),
      name: normalizedName,
      type,
    };

    const updated = [...this.categoriesState(), category];

    this.persist(updated);
    this.categoriesState.set(updated);
  }

  updateCategory(id: string, name: string, type: ClothingType): void {
    const normalizedName = name.trim().replace(/\s+/g, ' ');

    if (!normalizedName) {
      throw new Error('El nombre es obligatorio.');
    }

    if (!this.getById(id)) {
      throw new Error('La categoría no existe.');
    }

    if (this.exists(normalizedName, id)) {
      throw new Error('Ya existe una categoría con ese nombre.');
    }

    const updated = this.categoriesState().map((category) =>
      category.id === id ? { ...category, name: normalizedName, type } : category,
    );

    this.persist(updated);
    this.categoriesState.set(updated);
  }

  deleteCategory(id: string): void {
    const updated = this.categoriesState().filter((category) => category.id !== id);

    this.persist(updated);
    this.categoriesState.set(updated);
  }

  getById(id: string): ClothingCategory | undefined {
    return this.categories().find((category) => category.id === id);
  }

  private exists(name: string, excludeId?: string): boolean {
    const normalized = normalizeCategoryName(name);

    return this.categories().some(
      (category) =>
        category.id !== excludeId && normalizeCategoryName(category.name) === normalized,
    );
  }
}
