import { TestBed } from '@angular/core/testing';
import { Wardrobe } from './wardrobe';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_URL } from '../../../config/api.config';
import { ClothingItem, ClothingItemInput } from '../models/clothing-item.model';

describe('Wardrobe', () => {
  let service: Wardrobe;
  let http: HttpTestingController;
  const input: ClothingItemInput = {
    name: 'Camisa', categoryId: 'category-1', color: 'Azul', imageUrl: null,
    status: 'CLEAN', seasons: ['SUMMER'], styles: ['CASUAL'],
  };
  const item: ClothingItem = {
    ...input, id: 'item-1', category: { id: 'category-1', name: 'Camisas', type: 'TOP' },
    createdAt: '2026-10-26T12:00:00Z', updatedAt: '2026-10-26T12:00:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(Wardrobe);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends repeated filter values without replacing the shared wardrobe collection', async () => {
    const pending = service.findFiltered({categoryIds: ['one', 'two'], colors: ['Azul', 'Negro'], status: 'DIRTY', seasons: ['WINTER'], styles: ['CASUAL']});
    const request = http.expectOne(r => r.url === `${API_URL}/clothing-items`);
    expect(request.request.params.getAll('categoryIds')).toEqual(['one', 'two']);
    expect(request.request.params.getAll('colors')).toEqual(['Azul', 'Negro']);
    expect(request.request.params.get('status')).toBe('DIRTY');
    expect(request.request.params.getAll('seasons')).toEqual(['WINTER']);
    expect(request.request.params.getAll('styles')).toEqual(['CASUAL']);
    request.flush([item]);
    expect(await pending).toEqual([item]);
    expect(service.items()).toEqual([]);
  });

  async function load(): Promise<void> {
    const pending = service.loadFromApi();
    http.expectOne(`${API_URL}/clothing-items`).flush([item]);
    await pending;
  }

  it('requests one page with filters and leaves the full wardrobe cache unchanged', async () => {
    const pending = service.findPage({colors:['Azul','Negro'],status:'CLEAN'},2,12);
    const request = http.expectOne(r => r.url === `${API_URL}/clothing-items`);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('12');
    expect(request.request.params.getAll('colors')).toEqual(['Azul','Negro']);
    request.flush({items:[item],total:13,page:2,pageSize:12,totalPages:2});
    expect((await pending).total).toBe(13); expect(service.items()).toEqual([]);
  });

  it('adds the server garment only after POST succeeds', async () => {
    const pending = service.addItem(input);
    const request = http.expectOne(`${API_URL}/clothing-items`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(input);
    expect(service.items()).toEqual([]);
    request.flush(item);
    expect(await pending).toEqual(item);
    expect(service.items()).toEqual([item]);
  });

  it('patches only status and preserves other fields', async () => {
    await load();
    const pending = service.updateStatus(item.id, 'WASHING');
    const request = http.expectOne(`${API_URL}/clothing-items/${item.id}`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ status: 'WASHING' });
    expect(service.items()[0].status).toBe('CLEAN');
    request.flush({ ...item, status: 'WASHING' });
    await pending;
    expect(service.items()[0]).toEqual({ ...item, status: 'WASHING' });
  });

  it('retains the garment after failed PATCH', async () => {
    await load();
    const pending = service.updateItem(item.id, { color: 'Rojo' });
    const failure = expect(pending).rejects.toBeTruthy();
    http.expectOne(`${API_URL}/clothing-items/${item.id}`).flush({}, { status: 500, statusText: 'Error' });
    await failure;
    expect(service.items()).toEqual([item]);
  });

  it('retains a garment after failed DELETE and removes it after successful DELETE', async () => {
    await load();
    const pendingFailure = service.deleteItem(item.id);
    const failure = expect(pendingFailure).rejects.toBeTruthy();
    const request = http.expectOne(`${API_URL}/clothing-items/${item.id}`);
    expect(request.request.method).toBe('DELETE');
    request.flush({}, { status: 500, statusText: 'Error' });
    await failure;
    expect(service.items()).toEqual([item]);
    const pending = service.deleteItem(item.id);
    http.expectOne(`${API_URL}/clothing-items/${item.id}`).flush(null);
    await pending;
    expect(service.items()).toEqual([]);
  });

  it('loads an edit directly without a cached list', async () => {
    const pending = service.loadItemFromApi(item.id);
    http.expectOne(`${API_URL}/clothing-items/${item.id}`).flush(item);
    expect(await pending).toEqual(item);
    expect(service.getItemById(item.id)).toEqual(item);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
