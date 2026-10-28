import { Component, signal, inject, OnInit, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { HttpErrorResponse } from '@angular/common/http';

import { Category } from '../../services/category';
import { WardrobePagination } from '../../components/wardrobe-pagination/wardrobe-pagination';
import { Notification } from '../../../../services/notification';

import {
  ClothingCategory,
  CategoryWithCount,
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
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, WardrobePagination],
  templateUrl: './category-management.html',
  styleUrl: './category-management.scss',
})
export class CategoryManagement implements OnInit, OnDestroy {
  private readonly categoryService = inject(Category);
  private requestId = 0;
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(Notification);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly page = signal(1);
  readonly pageSize = signal(12);
  readonly total = signal(0);
  readonly totalPages = signal(1);
  readonly categoriesWithCount = signal<CategoryWithCount[]>([]);

  async reloadCategories(): Promise<void> {
    const id = ++this.requestId;
    this.loading.set(true); this.error.set(null);
    try {
      const result = await this.categoryService.findPage(this.page(),this.pageSize());
      if (id !== this.requestId) return;
      this.categoriesWithCount.set(result.items); this.total.set(result.total);
      this.page.set(result.page); this.totalPages.set(result.totalPages);
    } catch {
      if (id === this.requestId) this.error.set('No fue posible cargar las categorías.');
    } finally {
      if (id === this.requestId) this.loading.set(false);
    }
  }
  async ngOnInit(): Promise<void> { await this.reloadCategories(); }
  ngOnDestroy(): void { ++this.requestId; }
  changePage(page: number): void {
    if (this.loading() || page < 1 || page > this.totalPages() || page === this.page()) return;
    this.page.set(page); void this.reloadCategories();
  }
  changePageSize(size: number): void {
    if (this.loading() || ![12,24,48].includes(size) || size === this.pageSize()) return;
    this.pageSize.set(size); this.page.set(1); void this.reloadCategories();
  }

  async openCreateDialog(): Promise<void> {
    try { await this.categoryService.loadFromApi(); }
    catch { this.notification.error('No fue posible cargar las categorías.'); return; }
    const dialogRef = this.dialog.open<CategoryDialog, CategoryDialogData, CategoryDialogResult>(
      CategoryDialog,
      {
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        disableClose: true,
        data: {},
      },
    );

    dialogRef.afterClosed().subscribe(async (result) => {
      if (result?.action === 'created') {
        this.page.set(1); await this.reloadCategories();
        this.notification.success('Categoría creada correctamente.');
      }
    });
  }

  async openEditDialog(category: ClothingCategory): Promise<void> {
    try { await this.categoryService.loadFromApi(); }
    catch { this.notification.error('No fue posible cargar las categorías.'); return; }
    const dialogRef = this.dialog.open<CategoryDialog, CategoryDialogData, CategoryDialogResult>(
      CategoryDialog,
      {
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        disableClose: true,
        data: { category },
      },
    );

    dialogRef.afterClosed().subscribe(async (result) => {
      if (result?.action === 'updated') {
        await this.reloadCategories();
        this.notification.success('Categoría actualizada correctamente.');
      }
    });
  }

  confirmDelete(category: CategoryWithCount): void {
    const count = category.count;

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

      try {
        await this.categoryService.deleteCategory(category.id);
        await this.reloadCategories();

        this.notification.success('Categoría eliminada correctamente.');
      } catch (error) {
        console.error('Error al eliminar categoría:', error);

        if (error instanceof HttpErrorResponse) {
          if (error.status === 0) {
            this.notification.error('No fue posible conectar con el servidor.');
          } else if (error.status === 409) {
            this.notification.error('No puedes eliminar una categoría que contiene prendas.');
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
