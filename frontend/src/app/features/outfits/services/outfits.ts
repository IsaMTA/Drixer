import { accountCollection } from '../../auth/services/session-context';
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../../../config/api.config';
import { SavedOutfit, SaveOutfitInput } from '../models/outfit.model';

export function outfitErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No fue posible conectar con el servidor.';
    if (error.status === 400) return 'Verifica el nombre y las prendas del outfit.';
    if (error.status === 404) return 'El outfit ya no existe. Actualiza la lista.';
    if (error.status === 409 && typeof error.error?.message === 'string') return error.error.message;
  }
  return 'No fue posible completar la operación. Intenta nuevamente.';
}

@Injectable({ providedIn: 'root' })
export class Outfits {
  private readonly http = inject(HttpClient);
  private readonly state = accountCollection<SavedOutfit>();
  readonly items = this.state.asReadonly();
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.state.set(await firstValueFrom(this.http.get<SavedOutfit[]>(`${API_URL}/outfits`)));
    } catch (error) {
      this.error.set(outfitErrorMessage(error));
      throw error;
    } finally { this.loading.set(false); }
  }

  async save(input: SaveOutfitInput): Promise<SavedOutfit> {
    const outfit = await firstValueFrom(this.http.post<SavedOutfit>(`${API_URL}/outfits`, input));
    this.state.update(items => [outfit, ...items]);
    return outfit;
  }

  async rename(id: string, name: string): Promise<SavedOutfit> {
    const outfit = await firstValueFrom(this.http.patch<SavedOutfit>(`${API_URL}/outfits/${id}`, { name }));
    this.state.update(items => items.map(item => item.id === id ? outfit : item));
    return outfit;
  }

  async delete(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${API_URL}/outfits/${id}`));
    this.state.update(items => items.filter(item => item.id !== id));
  }
}
