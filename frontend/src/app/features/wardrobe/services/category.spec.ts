import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting,HttpTestingController} from '@angular/common/http/testing';
import {Category} from './category';
import {API_URL} from '../../../config/api.config';

describe('Category pagination service',()=>{
  let service: Category;let http: HttpTestingController;
  beforeEach(()=>{TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});service=TestBed.inject(Category);http=TestBed.inject(HttpTestingController);});
  afterEach(()=>http.verify());
  it('requests only a category page without replacing the full category cache',async()=>{
    const pending=service.findPage(2,12);const request=http.expectOne(r=>r.url===`${API_URL}/categories`);
    expect(request.request.params.get('page')).toBe('2');expect(request.request.params.get('pageSize')).toBe('12');
    request.flush({items:[{id:'one',name:'Camisas',type:'TOP',count:3}],total:13,page:2,pageSize:12,totalPages:2});
    expect((await pending).total).toBe(13);expect(service.categories()).toEqual([]);
  });
  it('deletes server-owned categories even when not in the full cache',async()=>{
    const pending=service.deleteCategory('one');const request=http.expectOne(`${API_URL}/categories/one`);
    expect(request.request.method).toBe('DELETE');request.flush(null);await pending;
  });
});
