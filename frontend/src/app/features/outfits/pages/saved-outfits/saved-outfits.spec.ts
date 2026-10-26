import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SavedOutfits } from './saved-outfits';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { Outfits } from '../../services/outfits';
import { SavedOutfit } from '../../models/outfit.model';
import { Notification } from '../../../../services/notification';

describe('SavedOutfits', () => {
  let component: SavedOutfits;
  let fixture: ComponentFixture<SavedOutfits>;
  const items = signal<SavedOutfit[]>([]);
  const error = signal<string | null>(null);
  const rename = vi.fn(async () => ({}));
  const remove = vi.fn(async () => {});
  const dialog = { open: vi.fn(() => ({ afterClosed: () => of(false) })) };

  beforeEach(async () => {
    items.set([]);
    error.set(null);
    rename.mockClear();
    remove.mockClear();
    await TestBed.configureTestingModule({
      imports: [SavedOutfits],
      providers: [provideRouter([]),
        { provide: MatDialog, useValue: dialog },
        { provide: Notification, useValue: {success: () => {}} },
        { provide: Outfits, useValue: { items, loading: signal(false), error, load: async () => {}, rename, delete: remove } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SavedOutfits);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const sample: SavedOutfit = {
    id: 'outfit', name: 'Viernes casual', season: 'SUMMER', style: 'CASUAL',
    createdAt: '2026-10-26T12:00:00Z', updatedAt: '2026-10-26T12:00:00Z',
    items: [{outfitId: 'outfit', clothingItemId: 'dress', position: 0, clothingItem: {
      id: 'dress', name: 'Vestido', categoryId: 'cat', category: { id: 'cat', name: 'Vestidos', type: 'ONE_PIECE' },
      color: 'Azul', imageUrl: null, status: 'DIRTY', seasons: ['SUMMER'], styles: ['CASUAL'], createdAt: '', updatedAt: '',
    }}],
  };

  it('shows an empty collection and a link to generate', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Tu colección comienza con un outfit');
  });

  it('shows saved garments and warns when they are unavailable', () => {
    items.set([sample]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Viernes casual');
    expect(fixture.nativeElement.textContent).toContain('Vestido');
    expect(fixture.nativeElement.textContent).toContain('Prendas no disponibles');
    expect(fixture.nativeElement.textContent).toContain('Sucia');
  });

  it('trims names and does not submit blank names', async () => {
    component.startRename(sample);
    component.editingName.set('  ');
    await component.rename(sample);
    expect(rename).not.toHaveBeenCalled();
    component.editingName.set('  Nuevo nombre  ');
    await component.rename(sample);
    expect(rename).toHaveBeenCalledWith('outfit', 'Nuevo nombre');
    expect(component.editingId()).toBeNull();
  });

  it('does not delete after cancelling confirmation', async () => {
    await component.confirmDelete(sample);
    expect(remove).not.toHaveBeenCalled();
    expect(component.pending()).toBeNull();
  });

  it('shows an API error with retry', () => {
    error.set('No fue posible conectar con el servidor.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Reintentar');
  });
});
