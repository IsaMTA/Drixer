import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

import { ClothingCard } from '../../components/clothing-card/clothing-card';
import { ClothingItem, ClothingStatus } from '../../models/clothing-item.model';

import { Wardrobe } from '../../services/wardrobe';
import { Notification } from '../../../../services/notification';

import { MatDialog } from '@angular/material/dialog';
import { DeleteClothingDialog } from '../../components/delete-clothing-dialog/delete-clothing-dialog';

@Component({
  selector: 'app-wardrobe-list',
  standalone: true,
  imports: [ClothingCard, RouterLink],
  templateUrl: './wardrobe-list.html',
  styleUrl: './wardrobe-list.scss',
})
export class WardrobeList implements OnInit {
  private readonly wardrobe = inject(Wardrobe);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(Notification);

  readonly items = this.wardrobe.items;
  readonly loading = this.wardrobe.loading;
  readonly error = this.wardrobe.error;
  readonly pending = signal<Set<string>>(new Set());

  readonly selectedCategory = signal('Todas');
  readonly selectedStatus = signal('ALL');

  readonly categories = computed(() => [
    'Todas',
    ...new Set(this.items().map((item) => item.category.name)),
  ]);

  readonly filteredItems = computed(() =>
    this.items().filter((item) => {
      const categoryMatches =
        this.selectedCategory() === 'Todas' || item.category.name === this.selectedCategory();

      const statusMatches =
        this.selectedStatus() === 'ALL' || item.status === this.selectedStatus();

      return categoryMatches && statusMatches;
    }),
  );

  async ngOnInit(): Promise<void> {
    try {
      await this.wardrobe.loadFromApi();
    } catch (error) {
      console.error('No fue posible cargar el guardarropa:', error);
    }
  }

  async changeStatus(event: { item: ClothingItem; status: ClothingStatus }): Promise<void> {
    if (this.pending().has(event.item.id)) return;
    if (event.item.status === event.status) {
      return;
    }

    this.pending.update(ids => new Set(ids).add(event.item.id));
    try {
      await this.wardrobe.updateStatus(event.item.id, event.status);

      const labels: Record<ClothingStatus, string> = {
        CLEAN: 'Disponible',
        DIRTY: 'Sucia',
        WASHING: 'En lavado',
      };

      this.notification.success(`Estado actualizado a: ${labels[event.status]}.`);
    } catch {
      this.notification.error('No fue posible actualizar el estado.');
    } finally {
      this.pending.update(ids => { const next = new Set(ids); next.delete(event.item.id); return next; });
    }
  }

  confirmDelete(item: ClothingItem): void {
    if (this.pending().has(item.id)) return;
    const dialogRef = this.dialog.open(DeleteClothingDialog, {
      width: '400px',
      maxWidth: 'calc(100vw - 32px)',
      data: {
        name: item.name,
      },
    });

    dialogRef.afterClosed().subscribe(async (confirmed) => {
      if (confirmed !== true || this.pending().has(item.id)) return;
      this.pending.update(ids => new Set(ids).add(item.id));

      try {
        await this.wardrobe.deleteItem(item.id);

        this.notification.success('Prenda eliminada correctamente.');
      } catch (error) {
        this.notification.error(error instanceof HttpErrorResponse && error.status === 409
          ? (error.error?.error ?? 'La prenda pertenece a un outfit guardado. Elimina primero ese outfit.')
          : 'No fue posible eliminar la prenda.');
      } finally {
        this.pending.update(ids => { const next = new Set(ids); next.delete(item.id); return next; });
      }
    });
  }
}
