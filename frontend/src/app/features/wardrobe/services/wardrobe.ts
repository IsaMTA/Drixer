import { accountCollection } from '../../auth/services/session-context';

import {
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';

import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
  ClothingItem,
  ClothingPage,
  ClothingFilters,
  ClothingItemInput,
  ClothingItemCreateInput,
  ClothingStatus,
} from '../models/clothing-item.model';

import { API_URL } from '../../../config/api.config';

@Injectable({
  providedIn: 'root',
})
export class Wardrobe {
  private readonly http = inject(HttpClient);

  private readonly itemsState = accountCollection<ClothingItem>();
  readonly items = this.itemsState.asReadonly();

  private readonly loadingState = signal(false);
  readonly loading = this.loadingState.asReadonly();

  private readonly errorState = signal<string | null>(null);
  readonly error = this.errorState.asReadonly();

  readonly totalItems = computed(
    () => this.items().length
  );

  readonly availableItems = computed(
    () => this.items().filter(
      item => item.status === 'CLEAN'
    )
  );

  async findFiltered(filters: ClothingFilters): Promise<ClothingItem[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (Array.isArray(value)) {
        for (const entry of value) params = params.append(key, entry);
      } else if (value) params = params.set(key, value);
    }
    return firstValueFrom(this.http.get<ClothingItem[]>(`${API_URL}/clothing-items`, { params }));
  }

  async findPage(filters: ClothingFilters, page: number, pageSize: number): Promise<ClothingPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    for (const [key, value] of Object.entries(filters)) {
      if (Array.isArray(value)) {
        for (const entry of value) params = params.append(key, entry);
      } else if (value) params = params.set(key, value);
    }
    return firstValueFrom(this.http.get<ClothingPage>(`${API_URL}/clothing-items`, {params}));
  }

  async loadFromApi(): Promise<void> {
    this.loadingState.set(true);
    this.errorState.set(null);

    try {
      const items = await firstValueFrom(
        this.http.get<ClothingItem[]>(
          `${API_URL}/clothing-items`
        )
      );

      this.itemsState.set(items);
    } catch (error) {
      console.error(
        'Error al cargar prendas:',
        error
      );

      this.errorState.set(
        'No fue posible cargar las prendas.'
      );

      throw error;
    } finally {
      this.loadingState.set(false);
    }
  }

  getItemById(id: string): ClothingItem | undefined {
    return this.items().find(
      item => item.id === id
    );
  }

  async loadItemFromApi(id: string): Promise<ClothingItem> {
    const item = await firstValueFrom(
      this.http.get<ClothingItem>(`${API_URL}/clothing-items/${id}`)
    );
    this.itemsState.update(items => [item, ...items.filter(entry => entry.id !== id)]);
    return item;
  }

  async addItem(input: ClothingItemCreateInput): Promise<ClothingItem> {
    const item = await firstValueFrom(
      this.http.post<ClothingItem>(`${API_URL}/clothing-items`, input)
    );
    this.itemsState.update(items => [item, ...items]);
    return item;
  }

  async updateStatus(id: string, status: ClothingStatus): Promise<ClothingItem> {
    return this.updateItem(id, { status });
  }

  async updateItem(id: string, changes: Partial<ClothingItemInput>): Promise<ClothingItem> {
    const updated = await firstValueFrom(
      this.http.patch<ClothingItem>(`${API_URL}/clothing-items/${id}`, changes)
    );
    this.itemsState.update(items => items.map(item => item.id === id ? updated : item));
    return updated;
  }

  async deleteItem(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${API_URL}/clothing-items/${id}`));
    this.itemsState.update(items => items.filter(item => item.id !== id));
  }
}
