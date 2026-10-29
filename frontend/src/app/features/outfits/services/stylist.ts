import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, fromEvent, takeUntil, timeout } from 'rxjs';
import { API_URL } from '../../../config/api.config';
import { ClothingItem } from '../../wardrobe/models/clothing-item.model';

export interface StylistMessage {role: 'user' | 'assistant'; text: string;}
export interface StylistProposal {
  name: string; explanation: string; clothingItemIds: string[];
  items: Pick<ClothingItem, 'id' | 'name' | 'color' | 'imageUrl' | 'status' | 'seasons' | 'styles' | 'category'>[];
}
export interface StylistResult {message: string; proposals: StylistProposal[]; steps: string[];}
export interface StylistRequest {
  message: string; date?: string; requiredIds: string[]; excludedIds: string[]; history: StylistMessage[];
}
@Injectable({providedIn: 'root'})
export class Stylist {
  private readonly http = inject(HttpClient);
  ask(input: StylistRequest, signal: AbortSignal): Promise<StylistResult> {
    return firstValueFrom(this.http.post<StylistResult>(`${API_URL}/stylist`, input)
      .pipe(timeout(70_000), takeUntil(fromEvent(signal, 'abort'))));
  }
}
