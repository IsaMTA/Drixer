import { WardrobePagination } from '../../components/wardrobe-pagination/wardrobe-pagination';
import { Overlay } from '@angular/cdk/overlay';
import { Dialog, DialogRef, DialogModule } from '@angular/cdk/dialog';
import { TemplateRef } from '@angular/core';
import { Category } from '../../services/category';
import { COLORS, SEASONS, STYLES } from '../../data/clothing-options';
import { ClothingFilters } from '../../models/clothing-item.model';
import { Component, computed, inject, signal, OnDestroy } from '@angular/core';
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
  imports: [ClothingCard, RouterLink, DialogModule, WardrobePagination],
  templateUrl: './wardrobe-list.html',
  styleUrl: './wardrobe-list.scss',
})
export class WardrobeList implements OnInit, OnDestroy {
  private readonly wardrobe = inject(Wardrobe);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(Notification);

  private readonly categoryService = inject(Category);
  private readonly filterDialog = inject(Dialog);
  private readonly overlay = inject(Overlay);
  private panelRef?: DialogRef;
  private requestId = 0;
  readonly page = signal(1);
  readonly pageSize = signal(12);
  readonly total = signal(0);
  readonly totalPages = signal(1);
  readonly items = signal<ClothingItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly pending = signal<Set<string>>(new Set());
  readonly filters = signal<ClothingFilters>({});
  readonly categories = this.categoryService.categories;
  readonly categoryError = this.categoryService.error;
  readonly colors = COLORS;
  readonly seasons = SEASONS;
  readonly styles = STYLES;
  readonly statuses = [
    { value: 'CLEAN', label: 'Disponibles' },
    { value: 'DIRTY', label: 'Sucias' },
    { value: 'WASHING', label: 'En lavado' },
  ] as const;
  readonly groups = computed(() => [
    { key: 'categoryIds' as const, label: 'Categoría', options: this.categories().map(c => ({value: c.id, label: c.name})) },
    { key: 'colors' as const, label: 'Color', options: this.colors.map(c => ({value: c, label: c})) },
    { key: 'seasons' as const, label: 'Temporada', options: this.seasons },
    { key: 'styles' as const, label: 'Estilo', options: this.styles },
  ]);
  readonly pills = computed(() => {
    const filters = this.filters();
    const pills: {key: keyof ClothingFilters; value: string; label: string}[] = [];
    for (const group of this.groups()) {
      for (const value of filters[group.key] ?? []) {
        pills.push({ key: group.key, value, label: `${group.label}: ${group.options.find(o => o.value === value)?.label ?? value}` });
      }
    }
    if (filters.status) pills.push({key: 'status', value: filters.status,
      label: `Estado: ${this.statuses.find(s => s.value === filters.status)?.label}`});
    return pills;
  });

  async ngOnInit(): Promise<void> {
    await Promise.all([this.refresh(), this.loadCategories()]);
  }
  async loadCategories(): Promise<void> {
    try { await this.categoryService.loadFromApi(); } catch { /* Error shown in panel. */ }
  }
  async refresh(): Promise<void> {
    const id = ++this.requestId;
    this.loading.set(true);
    this.error.set(null);
    try {
      const result = await this.wardrobe.findPage(this.filters(), this.page(), this.pageSize());
      if (id === this.requestId) {
        this.items.set(result.items); this.total.set(result.total);
        this.page.set(result.page); this.totalPages.set(result.totalPages);
      }
    } catch {
      if (id === this.requestId) this.error.set('No fue posible cargar las prendas.');
    } finally {
      if (id === this.requestId) this.loading.set(false);
    }
  }
  changePage(page: number): void {
    if (this.loading() || page < 1 || page > this.totalPages() || page === this.page()) return;
    this.page.set(page); void this.refresh();
  }
  changePageSize(pageSize: number): void {
    if (this.loading() || ![12, 24, 48].includes(pageSize) || pageSize === this.pageSize()) return;
    this.pageSize.set(pageSize); this.page.set(1); void this.refresh();
  }
  openFilters(template: TemplateRef<unknown>): void {
    this.panelRef = this.filterDialog.open(template, {
      ariaLabelledBy: 'filters-title', panelClass: 'wardrobe-filter-dialog',
      width: '100vw', maxWidth: '440px', height: '100dvh',
      positionStrategy: this.overlay.position().global().top('0').right('0'), autoFocus: 'first-tabbable',
    });
  }
  closeFilters(): void { this.panelRef?.close(); }
  ngOnDestroy(): void { ++this.requestId; this.closeFilters(); }
  selected(key: keyof ClothingFilters, value: string): boolean {
    const current = this.filters()[key];
    return Array.isArray(current) ? (current as string[]).includes(value) : current === value;
  }
  toggle(key: keyof ClothingFilters, value: string): void {
    if (key === 'status') {
      this.filters.update(f => ({...f, status: value ? value as ClothingStatus : undefined}));
    } else {
      this.filters.update(f => {
        const values: string[] = f[key] ?? [];
        return {...f, [key]: values.includes(value) ? values.filter(v => v !== value) : [...values, value]};
      });
    }
    this.page.set(1);
    void this.refresh();
  }
  removeFilter(key: keyof ClothingFilters, value: string): void {
    this.toggle(key, key === 'status' ? '' : value);
  }
  clearFilters(): void { this.filters.set({}); this.page.set(1); void this.refresh(); }

  async changeStatus(event: { item: ClothingItem; status: ClothingStatus }): Promise<void> {
    if (this.pending().has(event.item.id)) return;
    if (event.item.status === event.status) {
      return;
    }

    this.pending.update(ids => new Set(ids).add(event.item.id));
    try {
      await this.wardrobe.updateStatus(event.item.id, event.status);
      await this.refresh();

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
        await this.refresh();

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

