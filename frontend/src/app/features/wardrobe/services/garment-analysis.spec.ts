import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { GarmentAnalysis } from './garment-analysis';
import { API_URL } from '../../../config/api.config';

describe('GarmentAnalysis', () => {
  it('sends only the photo to the backend', async () => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    const http = TestBed.inject(HttpTestingController);
    const result = TestBed.inject(GarmentAnalysis).analyze('photo', new AbortController().signal);
    const request = http.expectOne(`${API_URL}/garment-analysis`);
    expect(request.request.method).toBe('POST'); expect(request.request.body).toEqual({image: 'photo'});
    request.flush({recognizable: false}); expect(await result).toEqual({recognizable: false}); http.verify();
  });
  it('cancels the subscription when the photo is replaced', async () => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    const http = TestBed.inject(HttpTestingController);
    const controller = new AbortController();
    const result = TestBed.inject(GarmentAnalysis).analyze('old', controller.signal);
    const rejected = expect(result).rejects.toBeDefined();
    const request = http.expectOne(`${API_URL}/garment-analysis`); controller.abort();
    await rejected; expect(request.cancelled).toBe(true); http.verify();
  });
});
