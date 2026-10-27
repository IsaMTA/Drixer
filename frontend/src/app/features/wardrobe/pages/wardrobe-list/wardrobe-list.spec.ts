import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { WardrobeList } from './wardrobe-list';
import { Wardrobe } from '../../services/wardrobe';
import { Category } from '../../services/category';
import { ClothingItem } from '../../models/clothing-item.model';

describe('Wardrobe filters', () => {
  const findFiltered = vi.fn();
  let component: WardrobeList;
  beforeEach(() => {
    findFiltered.mockReset().mockResolvedValue([]);
    TestBed.configureTestingModule({imports: [WardrobeList], providers: [
      provideRouter([]),
      {provide: Wardrobe, useValue: {findFiltered}},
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
    expect(findFiltered).toHaveBeenLastCalledWith({});
  });
  it('ignores out of order responses and uses the backend result count', async () => {
    let resolveOld!: (items: ClothingItem[]) => void;
    findFiltered.mockImplementationOnce(() => new Promise(resolve => resolveOld = resolve));
    const old = component.refresh();
    const latest = [{id: 'latest'}] as ClothingItem[];
    findFiltered.mockResolvedValueOnce(latest);
    await component.refresh();
    resolveOld([]);
    await old;
    expect(component.items()).toEqual(latest);
    expect(component.items().length).toBe(1);
    expect(component.loading()).toBe(false);
  });
});

