import { Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { HttpErrorResponse } from '@angular/common/http';

import { Category } from '../../services/category';
import { Wardrobe } from '../../services/wardrobe';
import { Notification } from '../../../../services/notification';

import {
  ClothingCategory,
  ClothingType,
  CLOTHING_TYPES,
} from '../../models/clothing-category.model';

import {
  CategoryDialog,
  CategoryDialogData,
  CategoryDialogResult,
} from '../../components/category-dialog/category-dialog';

import { ConfirmDialog } from '../../components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-category-management',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './category-management.html',
  styleUrl: './category-management.scss',
})
export class CategoryManagement implements OnInit {
  private readonly categoryService = inject(Category);
  private readonly wardrobe = inject(Wardrobe);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(Notification);

  readonly loading = this.categoryService.loading;
  readonly error = this.categoryService.error;

  async reloadCategories(): Promise<void> {
    try {
      await Promise.all([this.categoryService.loadFromApi(), this.wardrobe.loadFromApi()]);
    } catch {
      this.notification.error('No fue posible cargar las categorías.');
    }
  }

  async ngOnInit(): Promise<void> {
    await this.reloadCategories();
  }

  readonly categories = this.categoryService.categories;

  readonly categoriesWithCount = computed(() =>
    this.categories().map((category) => ({
      ...category,
      count: this.wardrobe.items().filter((item) => item.category.id === category.id).length,
    })),
  );

  openCreateDialog(): void {
    const dialogRef = this.dialog.open<CategoryDialog, CategoryDialogData, CategoryDialogResult>(
      CategoryDialog,
      {
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        disableClose: true,
        data: {},
      },
    );

    dialogRef.afterClosed().subscribe((result) => {
      if (result?.action === 'created') {
        this.notification.success('Categoría creada correctamente.');
      }
    });
  }

  openEditDialog(category: ClothingCategory): void {
    const dialogRef = this.dialog.open<CategoryDialog, CategoryDialogData, CategoryDialogResult>(
      CategoryDialog,
      {
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        disableClose: true,
        data: { category },
      },
    );

    dialogRef.afterClosed().subscribe((result) => {
      if (result?.action === 'updated') {
        this.notification.success('Categoría actualizada correctamente.');
      }
    });
  }

  confirmDelete(category: ClothingCategory): void {
    const count = this.wardrobe.items().filter((item) => item.category.id === category.id).length;

    if (count > 0) {
      this.notification.error(
        `No puedes eliminar "${category.name}" porque contiene ${count} prendas.`,
      );
      return;
    }

    const dialogRef = this.dialog.open(ConfirmDialog, {
      width: '420px',
      maxWidth: 'calc(100vw - 32px)',
      data: {
        title: 'Eliminar categoría',
        message: `¿Deseas eliminar la categoría "${category.name}"? Esta acción no se puede deshacer.`,
        confirmText: 'Eliminar',
      },
    });

    dialogRef.afterClosed().subscribe(async (confirmed) => {
      if (confirmed !== true) return;

      // Volvemos a verificar por si cambió el estado
      // mientras estaba abierto el modal.
      const hasItems = this.wardrobe.items().some((item) => item.category.id === category.id);

      if (hasItems) {
        this.notification.error('No puedes eliminar una categoría que contiene prendas.');
        return;
      }

      try {
        await this.categoryService.deleteCategory(category.id);

        this.notification.success('Categoría eliminada correctamente.');
      } catch (error) {
        console.error('Error al eliminar categoría:', error);

        if (error instanceof HttpErrorResponse) {
          if (error.status === 0) {
            this.notification.error('No fue posible conectar con el servidor.');
          } else if (error.status === 404) {
            this.notification.error('La categoría ya no existe en el servidor.');
          } else {
            this.notification.error('No fue posible eliminar la categoría.');
          }

          return;
        }

        this.notification.error('Ocurrió un error inesperado.');
      }
    });
  }

  getTypeLabel(type: ClothingType): string {
    return CLOTHING_TYPES.find((item) => item.value === type)?.label ?? type;
  }
}
