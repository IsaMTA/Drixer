import { accountCollection } from '../../auth/services/session-context';

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
  ClothingCategory,
  CategoryPage,
  ClothingType,
} from '../models/clothing-category.model';

import { normalizeCategoryName } from '../utils/category.utils';
import { API_URL } from '../../../config/api.config';

@Injectable({
  providedIn: 'root',
})
export class Category {
  private readonly http = inject(HttpClient);

  private readonly categoriesState = accountCollection<ClothingCategory>();
  readonly categories = this.categoriesState.asReadonly();

  private readonly loadingState = signal(false);
  readonly loading = this.loadingState.asReadonly();

  private readonly errorState = signal<string | null>(null);
  readonly error = this.errorState.asReadonly();

  async findPage(page: number, pageSize: number): Promise<CategoryPage> {
    const params = new HttpParams().set('page',page).set('pageSize',pageSize);
    return firstValueFrom(this.http.get<CategoryPage>(`${API_URL}/categories`, {params}));
  }

  async loadFromApi(): Promise<void> {
    this.loadingState.set(true);
    this.errorState.set(null);

    try {
      const categories = await firstValueFrom(
        this.http.get<ClothingCategory[]>(`${API_URL}/categories`)
      );

      this.categoriesState.set(categories);
    } catch (error) {
      console.error('Error al cargar categorías:', error);

      this.errorState.set(
        'No fue posible cargar las categorías desde el servidor.'
      );

      throw error;
    } finally {
      this.loadingState.set(false);
    }
  }

  async addCategory(
    name: string,
    type: ClothingType
  ): Promise<ClothingCategory> {
    const normalizedName = name.trim().replace(/\s+/g, ' ');

    if (!normalizedName) {
      throw new Error('El nombre es obligatorio.');
    }

    if (this.exists(normalizedName)) {
      throw new Error('Ya existe una categoría con ese nombre.');
    }

    const category = await firstValueFrom(
      this.http.post<ClothingCategory>(
        `${API_URL}/categories`,
        {
          name: normalizedName,
          type,
        }
      )
    );

    this.categoriesState.update(categories => [
      ...categories,
      category,
    ]);

    return category;
  }

  async updateCategory(
    id: string,
    name: string,
    type: ClothingType
  ): Promise<ClothingCategory> {
    const normalizedName = name.trim().replace(/\s+/g, ' ');

    if (!normalizedName) {
      throw new Error('El nombre es obligatorio.');
    }

    const existingCategory = this.getById(id);

    if (!existingCategory) {
      throw new Error('La categoría no existe.');
    }

    if (this.exists(normalizedName, id)) {
      throw new Error('Ya existe una categoría con ese nombre.');
    }

    const updatedCategory = await firstValueFrom(
      this.http.patch<ClothingCategory>(
        `${API_URL}/categories/${id}`,
        {
          name: normalizedName,
          type,
        }
      )
    );

    this.categoriesState.update(categories =>
      categories.map(category =>
        category.id === id ? updatedCategory : category
      )
    );

    return updatedCategory;
  }

  async deleteCategory(id: string): Promise<void> {
    // The management page can delete a server-owned category without a full local cache.
    await firstValueFrom(
      this.http.delete<void>(`${API_URL}/categories/${id}`)
    );

    this.categoriesState.update(categories =>
      categories.filter(category => category.id !== id)
    );
  }

  getById(id: string): ClothingCategory | undefined {
    return this.categories().find(
      category => category.id === id
    );
  }

  private exists(name: string, excludeId?: string): boolean {
    const normalizedName = normalizeCategoryName(name);

    return this.categories().some(
      category =>
        category.id !== excludeId &&
        normalizeCategoryName(category.name) === normalizedName
    );
  }
}
