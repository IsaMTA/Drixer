import {Component, computed, input, output} from '@angular/core';

@Component({
  selector: 'app-wardrobe-pagination', standalone: true,
  templateUrl: './wardrobe-pagination.html', styleUrl: './wardrobe-pagination.scss',
})
export class WardrobePagination {
  readonly pageSizeLabel = input('Prendas por página');
  readonly navigationLabel = input('Páginas del guardarropa');
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();
  readonly disabled = input(false);
  readonly pageChange = output<number>();
  readonly sizeChange = output<number>();
  readonly pageSizes = [12, 24, 48];
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  readonly first = computed(() => this.total() ? (this.page() - 1) * this.pageSize() + 1 : 0);
  readonly last = computed(() => Math.min(this.page() * this.pageSize(), this.total()));
  readonly visiblePages = computed(() => {
    const first = Math.max(1, Math.min(this.page() - 2, this.pages() - 4));
    return Array.from({length: Math.min(5, this.pages())}, (_, index) => first + index);
  });
  goTo(page: number): void {
    if (!this.disabled() && page >= 1 && page <= this.pages() && page !== this.page()) this.pageChange.emit(page);
  }
  selectSize(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    if (!this.disabled() && this.pageSizes.includes(value)) this.sizeChange.emit(value);
  }
}
