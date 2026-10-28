import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { WardrobeList } from './wardrobe-list';
import { Wardrobe } from '../../services/wardrobe';
import { Category } from '../../services/category';
import { ClothingItem, ClothingPage } from '../../models/clothing-item.model';

describe('Wardrobe filters', () => {
  const findPage = vi.fn();
  let component: WardrobeList;
  beforeEach(() => {
    findPage.mockReset().mockResolvedValue({items: [], total: 0, page: 1, pageSize: 12, totalPages: 1});
    TestBed.configureTestingModule({imports: [WardrobeList], providers: [
      provideRouter([]),
      {provide: Wardrobe, useValue: {findPage}},
      {provide: Category, useValue: {categories: signal([{id: 'one', name: 'Camisas'}]), error: signal(null), loadFromApi: vi.fn()}},
    ]});
    component = TestBed.createComponent(WardrobeList).componentInstance;
  });
  it('combines multiple selections, keeps one status and removes individual pills', () => {
    component.toggle('categoryIds', 'one');
    component.toggle('categoryIds', 'two');
    component.toggle('colors', 'Azul');
    component.toggle('seasons', 'SUMMER');
    component.toggle('styles', 'CASUAL');
    component.toggle('status', 'CLEAN');
    component.toggle('status', 'DIRTY');
    expect(component.filters()).toEqual({categoryIds: ['one', 'two'], colors: ['Azul'], seasons: ['SUMMER'], styles: ['CASUAL'], status: 'DIRTY'});
    expect(component.pills()).toHaveLength(6);
    component.removeFilter('categoryIds', 'one');
    expect(component.filters().categoryIds).toEqual(['two']);
    component.removeFilter('status', 'DIRTY');
    expect(component.filters().status).toBeUndefined();
    component.clearFilters();
    expect(component.pills()).toEqual([]);
    expect(findPage).toHaveBeenLastCalledWith({}, 1, 12);
  });
  it('ignores out of order responses and uses the backend result count', async () => {
    let resolveOld!: (items: ClothingPage) => void;
    findPage.mockImplementationOnce(() => new Promise(resolve => resolveOld = resolve));
    const old = component.refresh();
    const latest = [{id: 'latest'}] as ClothingItem[];
    findPage.mockResolvedValueOnce({items: latest, total: 25, page: 1, pageSize: 12, totalPages: 3});
    await component.refresh();
    resolveOld({items: [], total: 0, page: 1, pageSize: 12, totalPages: 1});
    await old;
    expect(component.items()).toEqual(latest);
    expect(component.items().length).toBe(1);
    expect(component.total()).toBe(25);
    expect(component.loading()).toBe(false);
  });
  it('requests the selected page and resets it when filters change', async () => {
    component.totalPages.set(4); component.changePage(3);
    expect(findPage).toHaveBeenLastCalledWith({},3,12);
    await Promise.resolve(); component.toggle('colors','Azul');
    expect(findPage).toHaveBeenLastCalledWith({colors:['Azul']},1,12);
  });
  it('resets to the first page when changing page size', () => {
    component.page.set(3); component.changePageSize(24);
    expect(findPage).toHaveBeenLastCalledWith({},1,24);
  });
  it('accepts a server correction when the last page disappears', async () => {
    component.page.set(3);
    findPage.mockResolvedValueOnce({items:[{id:'last'}],total:24,page:2,pageSize:12,totalPages:2});
    await component.refresh();
    expect(component.page()).toBe(2); expect(component.total()).toBe(24);
  });
  it('keeps an error state after failure instead of displaying stale cards as the new page', async () => {
    findPage.mockRejectedValueOnce(new Error('Network error'));
    await component.refresh(); expect(component.error()).toBeTruthy(); expect(component.loading()).toBe(false);
  });
});

