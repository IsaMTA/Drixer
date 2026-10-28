import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, fromEvent, takeUntil } from 'rxjs';
import { API_URL } from '../../../config/api.config';
import { ClothingType } from '../models/clothing-category.model';
import { ClothingSeason, ClothingStyle } from '../models/clothing-item.model';

export interface GarmentInterpretation {
  recognizable: boolean;
  name: string | null;
  type: ClothingType | null;
  categoryName: string | null;
  categoryId: string | null;
  color: string | null;
  seasons: ClothingSeason[];
  styles: ClothingStyle[];
  explanation: string;
  uncertainties: string[];
}

@Injectable({providedIn: 'root'})
export class GarmentAnalysis {
  private readonly http = inject(HttpClient);
  analyze(image: string, signal: AbortSignal): Promise<GarmentInterpretation> {
    return firstValueFrom(this.http.post<GarmentInterpretation>(`${API_URL}/garment-analysis`, {image})
      .pipe(takeUntil(fromEvent(signal, 'abort'))));
  }
}
