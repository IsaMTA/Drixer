import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { WardrobeForm } from './wardrobe-form';
import { Wardrobe } from '../../services/wardrobe';
import { Category } from '../../services/category';
import { GarmentAnalysis, GarmentInterpretation } from '../../services/garment-analysis';
import { Notification } from '../../../../services/notification';
import { signal } from '@angular/core';

describe('WardrobeForm visual analysis', () => {
  const interpretation: GarmentInterpretation = {
    recognizable: true, name: 'Camisa azul', type: 'TOP', categoryName: 'Camisas', categoryId: 'category-1',
    color: 'Azul', seasons: ['SPRING'], styles: ['CASUAL'], explanation: 'Veo una camisa azul.', uncertainties: [],
  };
  let component: WardrobeForm;
  let fixture: ComponentFixture<WardrobeForm>;
  let analyze: ReturnType<typeof vi.fn>;
  let add: ReturnType<typeof vi.fn>;
  beforeEach(async () => {
    analyze = vi.fn().mockResolvedValue({...interpretation});
    add = vi.fn().mockResolvedValue({});
    await TestBed.configureTestingModule({imports: [WardrobeForm], providers: [
      provideRouter([]),
      {provide: Wardrobe, useValue: {addItem: add, updateItem: vi.fn()}},
      {provide: Category, useValue: {categories: signal([{id: 'category-1', name: 'Camisas', type: 'TOP'}]), loadFromApi: vi.fn().mockResolvedValue(undefined)}},
      {provide: GarmentAnalysis, useValue: {analyze}},
      {provide: Notification, useValue: {success: vi.fn(), error: vi.fn()}},
    ]}).compileComponents();
    fixture = TestBed.createComponent(WardrobeForm);
    component = fixture.componentInstance;
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await component.ngOnInit();
    component.imagePreview.set('data:image/webp;base64,test');
  });
  function hasFields(): boolean {
    fixture.detectChanges();
    return !!fixture.nativeElement.querySelector('input[formControlName="name"]');
  }
  it('starts with only the photo input and its hint, without form or analysis card', () => {
    component.imagePreview.set(null);
    expect(hasFields()).toBe(false);
    expect(fixture.nativeElement.querySelector('#clothing-image')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.photo-hint')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.analysis-card')).toBeNull();
    expect(fixture.nativeElement.querySelector('button[type="submit"]')).toBeNull();
  });
  it('hides details during analysis and reveals the filled form after success', async () => {
    let resolve!: (value: GarmentInterpretation) => void;
    analyze.mockReturnValue(new Promise<GarmentInterpretation>(done => resolve = done));
    const pending = component.analyzePhoto();
    expect(hasFields()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Analizando tu prenda');
    resolve(interpretation); await pending;
    expect(hasFields()).toBe(true);
    expect(fixture.nativeElement.querySelector('input[formControlName="name"]').value).toBe('Camisa azul');
  });
  it('reveals manual fields and the error when analysis fails', async () => {
    analyze.mockRejectedValue(new HttpErrorResponse({status:503,error:{message:'Completa los datos manualmente.'}}));
    await component.analyzePhoto();
    expect(hasFields()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Completa los datos manualmente.');
  });
  it('reveals fields for an unrecognizable image and when switching to manual entry', async () => {
    analyze.mockResolvedValue({...interpretation,recognizable:false});
    await component.analyzePhoto(); expect(component.showDetails()).toBe(true);
    component.detailsReady.set(false); component.useManualEntry(); expect(component.showDetails()).toBe(true);
  });
  it('keeps the editing form visible from the start', () => {
    component.editingId.set('existing-item');
    expect(component.showDetails()).toBe(true);
  });
  it('hides previous fields when retrying and reveals them again when cancelling to manual entry', async () => {
    await component.analyzePhoto(); expect(component.showDetails()).toBe(true);
    let resolve!: (value: GarmentInterpretation) => void;
    analyze.mockReturnValue(new Promise<GarmentInterpretation>(done => resolve = done));
    const pending = component.analyzePhoto(); expect(component.showDetails()).toBe(false);
    component.useManualEntry(); expect(component.showDetails()).toBe(true);
    resolve(interpretation); await pending; expect(component.showDetails()).toBe(true);
  });
  it('fills an editable interpretation without saving anything', async () => {
    await component.analyzePhoto();
    expect(component.form.controls.name.value).toBe('Camisa azul');
    expect(component.form.controls.categoryId.value).toBe('category-1');
    expect(component.reviewed()).toBe(false);
    expect(add).not.toHaveBeenCalled();
  });
  it('requires explicit review, then saves the user corrections', async () => {
    await component.analyzePhoto();
    await component.save(); expect(add).not.toHaveBeenCalled();
    component.form.controls.name.setValue('Mi camisa');
    component.reviewed.set(true);
    await component.save();
    expect(add).toHaveBeenCalledWith(expect.objectContaining({name: 'Mi camisa', categoryId: 'category-1'}));
  });
  it('sends a new category only with the confirmed garment', async () => {
    analyze.mockResolvedValue({...interpretation, categoryId: null, categoryName: 'Polos'});
    await component.analyzePhoto();
    expect(component.form.controls.categoryId.value).toBe('__new__'); expect(add).not.toHaveBeenCalled();
    component.newCategoryForm.controls.name.setValue('Playeras polo');
    component.reviewed.set(true); await component.save();
    expect(add).toHaveBeenCalledWith(expect.objectContaining({newCategory: {name: 'Playeras polo', type: 'TOP'}}));
    expect(add.mock.calls[0][0].categoryId).toBeUndefined();
  });
  it('does not fill fields for an unrecognizable photo', async () => {
    analyze.mockResolvedValue({...interpretation, recognizable: false, name: null, type: null, categoryName: null, categoryId: null});
    await component.analyzePhoto(); expect(component.form.controls.name.value).toBe(''); expect(add).not.toHaveBeenCalled();
  });
  it('exposes a helpful error and permits manual entry after failure', async () => {
    analyze.mockRejectedValue(new HttpErrorResponse({status: 429, error: {message: 'Cuota agotada'}}));
    await component.analyzePhoto();
    expect(component.analysisError()).toBe('Cuota agotada'); expect(component.analyzing()).toBe(false);
    expect(component.interpretation()).toBeNull();
  });
  it('prevents duplicate analysis and saving during analysis', async () => {
    let resolve!: (value: GarmentInterpretation) => void;
    analyze.mockReturnValue(new Promise<GarmentInterpretation>(done => resolve = done));
    const pending = component.analyzePhoto(); await component.analyzePhoto(); await component.save();
    expect(analyze).toHaveBeenCalledTimes(1); expect(add).not.toHaveBeenCalled(); resolve(interpretation); await pending;
  });
  it('discards late results after choosing manual entry', async () => {
    let resolve!: (value: GarmentInterpretation) => void;
    analyze.mockReturnValue(new Promise<GarmentInterpretation>(done => resolve = done));
    const pending = component.analyzePhoto(); component.useManualEntry(); component.form.controls.name.setValue('Manual');
    resolve(interpretation); await pending;
    expect(component.form.controls.name.value).toBe('Manual'); expect(component.interpretation()).toBeNull();
  });
  it('does not apply results after destruction', async () => {
    let resolve!: (value: GarmentInterpretation) => void;
    analyze.mockReturnValue(new Promise<GarmentInterpretation>(done => resolve = done));
    const pending = component.analyzePhoto(); component.ngOnDestroy(); resolve(interpretation); await pending;
    expect(component.interpretation()).toBeNull();
  });
});
