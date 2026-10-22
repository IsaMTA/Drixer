import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClothingCard } from '../../components/clothing-card/clothing-card';
import { ClothingItem, ClothingStatus } from '../../models/clothing-item.model';
import { Wardrobe } from '../../services/wardrobe';
import { MatDialog } from '@angular/material/dialog';
import { DeleteClothingDialog } from '../../components/delete-clothing-dialog/delete-clothing-dialog';
import { Notification } from '../../../../services/notification';

@Component({
  selector: 'app-wardrobe-list',
  standalone: true,
  imports: [ClothingCard, RouterLink],
  templateUrl: './wardrobe-list.html',
  styleUrl: './wardrobe-list.scss',
})
export class WardrobeList {
  private readonly wardrobe = inject(Wardrobe);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(Notification);

  readonly items = this.wardrobe.items;

  readonly selectedCategory = signal('Todas');
  readonly selectedStatus = signal('ALL');

  readonly categories = computed(() => [
    'Todas',
    ...new Set(this.items().map((item) => item.category)),
  ]);

  readonly filteredItems = computed(() =>
    this.items().filter((item) => {
      const categoryMatches =
        this.selectedCategory() === 'Todas' || item.category === this.selectedCategory();

      const statusMatches =
        this.selectedStatus() === 'ALL' || item.status === this.selectedStatus();

      return categoryMatches && statusMatches;
    }),
  );

  changeStatus(event: { item: ClothingItem; status: ClothingStatus }): void {
    if (event.item.status === event.status) {
      return;
    }

    try {
      this.wardrobe.updateStatus(event.item.id, event.status);

      const labels: Record<ClothingStatus, string> = {
        CLEAN: 'Disponible',
        DIRTY: 'Sucia',
        WASHING: 'En lavado',
      };

      this.notification.success(`Estado actualizado a: ${labels[event.status]}.`);
    } catch {
      this.notification.error('No fue posible actualizar el estado.');
    }
  }

  confirmDelete(item: ClothingItem): void {
    const dialogRef = this.dialog.open(DeleteClothingDialog, {
      width: '400px',
      maxWidth: 'calc(100vw - 32px)',
      data: {
        name: item.name,
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed !== true) return;

      try {
        this.wardrobe.deleteItem(item.id);

        this.notification.success('Prenda eliminada correctamente.');
      } catch {
        this.notification.error('No fue posible eliminar la prenda.');
      }
    });
  }
}
