import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { Category } from '../../services/category';
import { Wardrobe } from '../../services/wardrobe';
import { Notification } from '../../../../services/notification';
import { getStorageErrorMessage } from '../../../../utils/storage-error.utils';

import {
  ClothingCategory,
  ClothingType,
  CLOTHING_TYPES,
} from '../../models/clothing-category.model';

import {
  CategoryDialog,
  CategoryDialogData,
  CategoryDialogResult
} from '../../components/category-dialog/category-dialog';

import { ConfirmDialog } from '../../components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-category-management',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './category-management.html',
  styleUrl: './category-management.scss',
})
export class CategoryManagement {
  private readonly categoryService = inject(Category);
  private readonly wardrobe = inject(Wardrobe);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(Notification);

  readonly categories = this.categoryService.categories;

  readonly categoriesWithCount = computed(() =>
    this.categories().map((category) => ({
      ...category,
      count: this.wardrobe.items().filter((item) => item.category === category.name).length,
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
    const count = this.wardrobe.items().filter((item) => item.category === category.name).length;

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

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed !== true) return;

      try {
        this.categoryService.deleteCategory(category.id);

        this.notification.success('Categoría eliminada correctamente.');
      } catch (error) {
        this.showError(error);
      }
    });
  }

  getTypeLabel(type: ClothingType): string {
    return CLOTHING_TYPES.find((item) => item.value === type)?.label ?? type;
  }

  private showError(error: unknown): void {
    this.notification.error(getStorageErrorMessage(error));
  }
}
