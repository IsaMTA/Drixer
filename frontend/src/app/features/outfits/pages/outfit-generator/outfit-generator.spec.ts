import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OutfitGenerator } from './outfit-generator';
import { computed, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Wardrobe } from '../../../wardrobe/services/wardrobe';
import { ClothingItem } from '../../../wardrobe/models/clothing-item.model';
import { Outfits } from '../../services/outfits';
import { Notification } from '../../../../services/notification';
import { Stylist } from '../../services/stylist';

describe('OutfitGenerator', () => {
  let component: OutfitGenerator;
  let fixture: ComponentFixture<OutfitGenerator>;
  const items = signal<ClothingItem[]>([]);
  const error = signal<string | null>(null);

  beforeEach(async () => {
    items.set([]);
    error.set(null);
    await TestBed.configureTestingModule({
      imports: [OutfitGenerator],
      providers: [provideRouter([]),
        { provide: Outfits, useValue: { save: async () => ({}) } },
        { provide: Notification, useValue: {success: () => {}} },
        { provide: Stylist, useValue: {ask: async () => ({message: '', proposals: [], steps: []})} },
        { provide: Wardrobe, useValue: {
        items, totalItems: computed(() => items().length), loading: signal(false), error,
        loadFromApi: async () => {},
      } }],
    }).compileComponents();

    fixture = TestBed.createComponent(OutfitGenerator);
    component = fixture.componentInstance;
    component.mode.set('quick');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('switches between linked tab panels by click and keyboard with one tab stop', async () => {
    const root = fixture.nativeElement as HTMLElement;
    const stylist = root.querySelector<HTMLButtonElement>('#stylist-tab')!;
    const quick = root.querySelector<HTMLButtonElement>('#quick-tab')!;
    expect(quick.getAttribute('aria-selected')).toBe('true');
    expect(stylist.tabIndex).toBe(-1);
    stylist.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelector<HTMLElement>('#stylist-panel')!.hidden).toBe(false);
    expect(root.querySelector<HTMLElement>('#quick-panel')!.hidden).toBe(true);
    expect(root.querySelector('app-outfit-stylist')).toBeTruthy();
    stylist.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true}));
    fixture.detectChanges();
    expect(quick.getAttribute('aria-selected')).toBe('true');
    expect(quick.tabIndex).toBe(0);
    expect(document.activeElement).toBe(quick);
    expect(root.querySelector('.preferences')).toBeTruthy();
    expect(root.querySelector('app-outfit-stylist')).toBeNull();
  });

  it('explains an empty wardrobe and disables generation', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Tu guardarropa está por estrenar');
    expect(fixture.nativeElement.querySelector('.preferences button').disabled).toBe(true);
  });

  it('clears a previous result when filters change', () => {
    component.selectedIndex.set(2);
    component.setSeason('SUMMER');
    expect(component.selectedIndex()).toBeNull();
    expect(component.preferences().season).toBe('SUMMER');
  });

  it('renders a complete outfit and clears it when preferences no longer match', () => {
    const types = ['TOP', 'BOTTOM', 'FOOTWEAR'] as const;
    items.set(types.map((type, index) => ({
      id: String(index), name: `Prenda ${index}`, categoryId: type,
      category: { id: type, name: type, type }, color: 'Azul', imageUrl: null,
      status: 'CLEAN', seasons: ['SUMMER'], styles: ['CASUAL'], createdAt: '', updatedAt: '',
    })));
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.preferences button') as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.outfit-card').length).toBe(3);
    expect(fixture.nativeElement.textContent).toContain('Esta es la única combinación');
    component.setStyle('FORMAL');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.outfit-card').length).toBe(0);
    expect(button.disabled).toBe(true);
  });

  it('shows a retry when the API fails', () => {
    error.set('No fue posible cargar las prendas.');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Reintentar');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
  });
});
