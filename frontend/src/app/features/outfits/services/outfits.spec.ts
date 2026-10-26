import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_URL } from '../../../config/api.config';
import { SavedOutfit, SaveOutfitInput } from '../models/outfit.model';
import { Outfits } from './outfits';

describe('Outfits persistence', () => {
  let service: Outfits;
  let http: HttpTestingController;
  const sample: SavedOutfit = { id: 'outfit', name: 'Casual', season: null, style: null,
    items: [], createdAt: '', updatedAt: '' };
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    service = TestBed.inject(Outfits);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  async function load() {
    const pending = service.load();
    http.expectOne(`${API_URL}/outfits`).flush([sample]);
    await pending;
  }
  it('saves garment ids and uses the persisted response', async () => {
    const input: SaveOutfitInput = { name: 'Casual', clothingItemIds: ['dress', 'shoes'], season: null, style: null };
    const pending = service.save(input);
    const request = http.expectOne(`${API_URL}/outfits`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(input);
    expect(service.items()).toEqual([]);
    request.flush(sample);
    expect(await pending).toEqual(sample);
    expect(service.items()).toEqual([sample]);
  });
  it('renames only after PATCH succeeds', async () => {
    await load();
    const pending = service.rename('outfit', 'Formal');
    const request = http.expectOne(`${API_URL}/outfits/outfit`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({name: 'Formal'});
    request.flush({...sample, name: 'Formal'});
    await pending;
    expect(service.items()[0].name).toBe('Formal');
  });
  it('keeps saved outfits when DELETE fails and removes only after success', async () => {
    await load();
    const failed = service.delete('outfit');
    const assertion = expect(failed).rejects.toBeTruthy();
    http.expectOne(`${API_URL}/outfits/outfit`).flush({}, {status: 500, statusText: 'Error'});
    await assertion;
    expect(service.items()).toEqual([sample]);
    const pending = service.delete('outfit');
    http.expectOne(`${API_URL}/outfits/outfit`).flush(null);
    await pending;
    expect(service.items()).toEqual([]);
  });
  it('exposes load errors without treating failure as an empty collection', async () => {
    const failed = service.load();
    const assertion = expect(failed).rejects.toBeTruthy();
    http.expectOne(`${API_URL}/outfits`).flush({}, {status: 500, statusText: 'Error'});
    await assertion;
    expect(service.error()).toBeTruthy();
    expect(service.loading()).toBe(false);
  });
});
