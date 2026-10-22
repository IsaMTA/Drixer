
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';

import {
  ClothingItem,
  ClothingStatus
} from '../../models/clothing-item.model';

@Component({
  selector: 'app-clothing-card',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatMenuModule
  ],
  templateUrl: './clothing-card.html',
  styleUrl: './clothing-card.scss'
})
export class ClothingCard {
  item = input.required<ClothingItem>();

  statusChange = output<{
    item: ClothingItem;
    status: ClothingStatus;
  }>();

  delete = output<ClothingItem>();

  getStatusLabel(status: ClothingStatus): string {
    const labels = {
      CLEAN: 'Disponible',
      DIRTY: 'Sucia',
      WASHING: 'En lavado'
    };

    return labels[status];
  }

  changeStatus(status: ClothingStatus): void {
    this.statusChange.emit({
      item: this.item(),
      status
    });
  }
}
