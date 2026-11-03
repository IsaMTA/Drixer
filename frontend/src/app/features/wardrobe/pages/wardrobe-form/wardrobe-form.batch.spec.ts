import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { SessionContext } from '../../../auth/services/session-context';
import { GarmentDraftStore } from '../../services/garment-draft-store';
import { WardrobeForm } from './wardrobe-form';
import { Wardrobe } from '../../services/wardrobe';
import { Category } from '../../services/category';
import { GarmentAnalysis, GarmentInterpretation } from '../../services/garment-analysis';
import { Notification } from '../../../../services/notification';

describe('WardrobeForm multiple photos', () => {
  const result: GarmentInterpretation = {
    recognizable: true, name: 'Camisa azul', type: 'TOP', categoryName: 'Camisas', categoryId: 'cat-1',
    color: 'Azul', seasons: ['SPRING'], styles: ['CASUAL'], explanation: 'Camisa azul.', uncertainties: [],
  };
  let fixture: ComponentFixture<WardrobeForm>;
  let component: WardrobeForm;
  let analyze: ReturnType<typeof vi.fn>;
  let add: ReturnType<typeof vi.fn>;
  const draftStore = {load: vi.fn(), save: vi.fn()};
  let success: ReturnType<typeof vi.fn>;
  const photo = (name: string) => new File(['photo'], name, {type: 'image/jpeg'});
  const select = async (files: File[]) => {
    await component.onImageSelected({target: {files, value: 'photos'}} as unknown as Event);
    fixture.detectChanges();
  };
  const ready = () => vi.waitFor(() => expect(component.pendingGarments().every(item => item.state === 'ready')).toBe(true));
  const open = (index = 0) => {
    component.openGarment(component.pendingGarments()[index].id);
    fixture.detectChanges();
  };
  beforeEach(async () => {
    draftStore.load.mockReset().mockResolvedValue([]);
    draftStore.save.mockReset().mockResolvedValue(undefined);
    analyze = vi.fn().mockResolvedValue({...result});
    add = vi.fn().mockResolvedValue({});
    success = vi.fn();
    await TestBed.configureTestingModule({imports: [WardrobeForm], providers: [
      provideRouter([]),
      {provide: GarmentDraftStore, useValue: draftStore},
      {provide: Wardrobe, useValue: {addItem: add, updateItem: vi.fn()}},
      {provide: Category, useValue: {categories: signal([{id: 'cat-1', name: 'Camisas', type: 'TOP'}]), loadFromApi: vi.fn().mockResolvedValue(undefined)}},
      {provide: GarmentAnalysis, useValue: {analyze}},
      {provide: Notification, useValue: {success, error: vi.fn()}},
    ]}).compileComponents();
    fixture = TestBed.createComponent(WardrobeForm);
    component = fixture.componentInstance;
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(component as unknown as {compressImage(file: File): Promise<string>}, 'compressImage')
      .mockImplementation(async file => 'data:image/webp;base64,' + file.name);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('restores completed and interrupted cards for the account and removes saved draft entries', async () => {
    const session = TestBed.inject(SessionContext);
    session.setUser({id: 'account-1'} as NonNullable<ReturnType<typeof session.user>>);
    const first = {id: 4, filename: 'ready.jpg', image: 'data:image/webp;base64,ready',
      file: null, state: 'ready', interpretation: result, error: ''};
    const second = {id: 5, filename: 'pending.jpg', image: null,
      file: photo('pending.jpg'), state: 'analyzing', interpretation: null, error: ''};
    draftStore.load.mockResolvedValue([first, second]);
    await component.ngOnInit();
    expect(component.batchMode()).toBe(true);
    expect(draftStore.load).toHaveBeenCalledWith('account-1');
    await ready();
    expect(analyze).toHaveBeenCalledTimes(1);
    component.removeGarment(first.id);
    expect(draftStore.save).toHaveBeenLastCalledWith('account-1', [
      expect.objectContaining({id: second.id, state: 'ready'}),
    ]);
    component.removeGarment(second.id);
    expect(draftStore.save).toHaveBeenLastCalledWith('account-1', []);
  });

  it('keeps the current inline flow for one photo', async () => {
    await select([photo('one.jpg')]);
    await vi.waitFor(() => expect(component.showDetails()).toBe(true));
    expect(component.batchMode()).toBe(false);
    expect(component.pendingGarments()).toHaveLength(0);
    expect(component.form.controls.name.value).toBe(result.name);
    component.reviewed.set(true);
    await component.save();
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/wardrobe']);
  });

  it('keeps the first photo when another is picked separately from the page', async () => {
    const input = fixture.nativeElement.querySelector('#clothing-image') as HTMLInputElement;
    expect(input.multiple).toBe(true);
    await select([photo('one.jpg')]);
    await vi.waitFor(() => expect(component.showDetails()).toBe(true));
    fixture.detectChanges();
    const picker = fixture.nativeElement.querySelector('input[type="file"]:not(#clothing-image)') as HTMLInputElement;
    expect(picker.multiple).toBe(true);
    Object.defineProperty(picker, 'files', {value: [photo('two.jpg')]});
    picker.dispatchEvent(new Event('change'));
    await ready();
    expect(component.pendingGarments().map(item => item.filename)).toEqual(['one.jpg', 'two.jpg']);
    expect(analyze).toHaveBeenCalledTimes(2);
  });

  it('shows every photo before the queued analyses run and keeps its thumbnail stable', async () => {
    let finish!: (value: GarmentInterpretation) => void;
    analyze.mockImplementationOnce(() => new Promise<GarmentInterpretation>(resolve => finish = resolve));
    await select([photo('one.jpg'), photo('two.jpg')]);
    const images = () => Array.from(fixture.nativeElement.querySelectorAll('.pending-image img') as NodeListOf<HTMLImageElement>);
    const initial = images().map(img => img.getAttribute('src'));
    expect(initial).toHaveLength(2);
    expect(initial.every(src => src?.startsWith('blob:'))).toBe(true);
    expect(component.pendingGarments()[1].state).toBe('queued');
    finish(result);
    await ready();
    fixture.detectChanges();
    expect(images().map(img => img.getAttribute('src'))).toEqual(initial);
    expect(fixture.nativeElement.querySelector('.pending-details').textContent).not.toContain(result.name);
  });

  it('shows independent cards and opens only finished analyses', async () => {
    let finish!: (value: GarmentInterpretation) => void;
    analyze.mockResolvedValueOnce({...result});
    analyze.mockImplementationOnce(() => new Promise<GarmentInterpretation>(resolve => finish = resolve));
    await select([photo('one.jpg'), photo('two.jpg')]);
    await vi.waitFor(() => expect(component.pendingGarments()[1].state).toBe('analyzing'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.pending-card')).toHaveLength(2);
    expect(component.pendingGarments()[0].state).toBe('ready');
    open(1);
    expect(component.selectedGarment()).toBeNull();
    open(0);
    expect(component.form.controls.name.value).toBe(result.name);
    expect(component.imagePreview()).toContain('one.jpg');
    expect(component.reviewed()).toBe(false);
    expect(add).not.toHaveBeenCalled();
    finish({...result, name: 'Otra camisa'});
    await ready();
    expect(component.form.controls.name.value).toBe(result.name);
  });

  it('keeps canceled cards and restores their own suggestions when reopened', async () => {
    await select([photo('one.jpg'), photo('two.jpg')]); await ready(); open();
    component.form.controls.name.setValue('Sin confirmar');
    component.reviewed.set(true);
    component.closeGarment();
    await vi.waitFor(() => expect(component.selectedGarment()).toBeNull());
    expect(component.pendingGarments()).toHaveLength(2);
    open();
    expect(component.form.controls.name.value).toBe(result.name);
    expect(component.reviewed()).toBe(false);
    expect(add).not.toHaveBeenCalled();
  });

  it('requires review, saves corrections, closes and removes only the saved card', async () => {
    await select([photo('one.jpg'), photo('two.jpg')]); await ready(); open();
    await component.save(); expect(add).not.toHaveBeenCalled();
    component.form.controls.name.setValue('Mi camisa'); component.reviewed.set(true);
    await component.save();
    await vi.waitFor(() => expect(component.selectedGarment()).toBeNull());
    expect(add).toHaveBeenCalledWith(expect.objectContaining({name: 'Mi camisa', imageUrl: 'data:image/webp;base64,one.jpg'}));
    expect(success).toHaveBeenCalledWith('Prenda guardada con éxito.');
    expect(component.pendingGarments().map(item => item.filename)).toEqual(['two.jpg']);
    expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
  });

  it('retains the modal and card on save error and prevents closing while saving', async () => {
    let rejectSave!: (error: Error) => void;
    add.mockImplementationOnce(() => new Promise((_, reject) => rejectSave = reject));
    await select([photo('one.jpg'), photo('two.jpg')]); await ready(); open();
    component.reviewed.set(true);
    const saving = component.save();
    component.closeGarment(); await component.save();
    expect(component.selectedGarment()).not.toBeNull();
    expect(add).toHaveBeenCalledTimes(1);
    rejectSave(new Error('Sin conexión')); await saving;
    expect(component.saveError()).toBe('Sin conexión');
    expect(component.pendingGarments()).toHaveLength(2);
    expect(component.selectedGarment()).not.toBeNull();
    await component.save();
    expect(component.pendingGarments()).toHaveLength(1);
  });

  it('opens API failures with only the photo and empty fields and supports manual saving', async () => {
    analyze.mockRejectedValueOnce(new HttpErrorResponse({status: 429, error: {message: 'Cuota agotada'}}));
    await select([photo('one.jpg'), photo('two.jpg')]);
    await vi.waitFor(() => expect(component.pendingGarments()[0].state).toBe('error'));
    await vi.waitFor(() => expect(component.pendingGarments()[1].state).toBe('ready'));
    open(1); component.closeGarment();
    await vi.waitFor(() => expect(component.selectedGarment()).toBeNull());
    open(0);
    expect(component.analysisError()).toBe('Cuota agotada');
    expect(component.interpretation()).toBeNull();
    expect(component.imagePreview()).toContain('one.jpg');
    expect(component.form.getRawValue()).toEqual({name: '', categoryId: '', color: '', seasons: [], styles: [], status: 'CLEAN'});
    component.form.patchValue({name: 'Manual', categoryId: 'cat-1', color: 'Azul', seasons: ['SPRING'], styles: ['CASUAL']});
    await component.save();
    expect(add).toHaveBeenCalledWith(expect.objectContaining({name: 'Manual'}));
    expect(component.pendingGarments()).toHaveLength(1);
  });

  it('lets the user cancel manual entry without losing the card', async () => {
    analyze.mockRejectedValue(new Error('Failed'));
    await select([photo('one.jpg'), photo('two.jpg')]);
    await vi.waitFor(() => expect(component.pendingGarments().every(item => item.state === 'error')).toBe(true));
    open(); component.closeGarment();
    await vi.waitFor(() => expect(component.selectedGarment()).toBeNull());
    expect(component.pendingGarments()).toHaveLength(2);
    expect(add).not.toHaveBeenCalled();
  });

  it('discards a deleted analysis and waits before starting the next server request', async () => {
    let finish!: (value: GarmentInterpretation) => void;
    analyze.mockImplementationOnce(() => new Promise<GarmentInterpretation>(resolve => finish = resolve));
    await select([photo('one.jpg'), photo('two.jpg')]);
    await vi.waitFor(() => expect(analyze).toHaveBeenCalledTimes(1));
    const controllerSignal = analyze.mock.calls[0][1] as AbortSignal;
    component.removeGarment(component.pendingGarments()[0].id);
    expect(controllerSignal.aborted).toBe(false);
    expect(analyze).toHaveBeenCalledTimes(1);
    finish(result);
    await ready();
    expect(analyze).toHaveBeenCalledTimes(2);
    expect(component.pendingGarments().map(item => item.filename)).toEqual(['two.jpg']);
  });

  it('validates every file and allows removing queued and invalid cards', async () => {
    analyze.mockReturnValue(new Promise(() => {}));
    await select([photo('one.jpg'), photo('two.jpg'), photo('queued.jpg'), new File(['bad'], 'bad.txt', {type: 'text/plain'})]);
    await vi.waitFor(() => expect(analyze).toHaveBeenCalledTimes(1));
    expect(component.pendingGarments()[2].state).toBe('queued');
    expect(component.pendingGarments()[3].state).toBe('invalid');
    component.removeGarment(component.pendingGarments()[2].id);
    component.removeGarment(component.pendingGarments()[2].id);
    expect(component.pendingGarments()).toHaveLength(2);
    expect(analyze).toHaveBeenCalledTimes(1);
  });

  it('keeps batch mode after the last card is removed and appends later single photos', async () => {
    await select([photo('one.jpg'), photo('two.jpg')]); await ready();
    for (const item of component.pendingGarments()) component.removeGarment(item.id);
    expect(component.batchMode()).toBe(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.batch-empty')).toBeTruthy();
    await select([photo('three.jpg')]); await ready();
    expect(component.pendingGarments().map(item => item.filename)).toEqual(['three.jpg']);
    expect(component.batchMode()).toBe(true);
  });

  it('uses manual entry for an unrecognized image without leaking suggested fields', async () => {
    analyze.mockResolvedValueOnce({...result, recognizable: false, explanation: 'No veo una prenda clara.'});
    await select([photo('one.jpg'), photo('two.jpg')]);
    await vi.waitFor(() => expect(component.pendingGarments()[0].state).toBe('error'));
    open();
    expect(component.analysisError()).toBe('No veo una prenda clara.');
    expect(component.form.controls.name.value).toBe('');
    expect(component.interpretation()).toBeNull();
    expect(component.imagePreview()).toContain('one.jpg');
  });

  it('does not analyze oversized or unreadable photos and continues the queue', async () => {
    const compress = vi.mocked((component as unknown as {compressImage(file: File): Promise<string>}).compressImage);
    compress.mockRejectedValueOnce(new Error('Invalid image'));
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.jpg', {type: 'image/jpeg'});
    await select([oversized, photo('corrupt.jpg'), photo('valid.jpg')]);
    await vi.waitFor(() => expect(component.pendingGarments()[2].state).toBe('ready'));
    expect(component.pendingGarments().map(item => item.state)).toEqual(['invalid', 'invalid', 'ready']);
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(compress).toHaveBeenCalledTimes(2);
  });

  it('opens the shared form from the card button and cancels from the modal', async () => {
    await select([photo('one.jpg'), photo('two.jpg')]); await ready(); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.pending-content') as HTMLButtonElement).click();
    fixture.detectChanges();
    const modal = document.querySelector('.garment-modal')!;
    expect(modal).toBeTruthy();
    expect((modal.querySelector('[formControlName="name"]') as HTMLInputElement).value).toBe(result.name);
    (modal.querySelector('[aria-label="Cerrar revisión"]') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(component.selectedGarment()).toBeNull());
    expect(component.pendingGarments()).toHaveLength(2);
  });

  it('aborts all active requests and ignores results after leaving the page', async () => {
    let finish!: (value: GarmentInterpretation) => void;
    analyze.mockImplementation(() => new Promise<GarmentInterpretation>(resolve => finish = resolve));
    await select([photo('one.jpg'), photo('two.jpg'), photo('queued.jpg')]);
    await vi.waitFor(() => expect(analyze).toHaveBeenCalledTimes(1));
    component.ngOnDestroy();
    expect(analyze.mock.calls.every(call => (call[1] as AbortSignal).aborted)).toBe(true);
    finish(result); await Promise.resolve();
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(component.pendingGarments().every(item => item.state !== 'ready')).toBe(true);
  });
});
