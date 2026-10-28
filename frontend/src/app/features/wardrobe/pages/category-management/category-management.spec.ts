import {TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {MatDialog} from '@angular/material/dialog';
import {Subject} from 'rxjs';
import {CategoryManagement} from './category-management';
import {Category} from '../../services/category';
import {Notification} from '../../../../services/notification';
import {CategoryPage, CategoryWithCount} from '../../models/clothing-category.model';

describe('CategoryManagement pagination', () => {
  const item: CategoryWithCount = {id:'one',name:'Camisas',type:'TOP',count:2};
  const page: CategoryPage = {items:[item],total:25,page:1,pageSize:12,totalPages:3};
  let component: CategoryManagement;
  let findPage: ReturnType<typeof vi.fn>;
  let deleted: ReturnType<typeof vi.fn>;
  let open: ReturnType<typeof vi.fn>;
  let closed: Subject<unknown>;
  beforeEach(() => {
    findPage=vi.fn().mockResolvedValue(page);deleted=vi.fn().mockResolvedValue(undefined);closed=new Subject();
    open=vi.fn().mockReturnValue({afterClosed:()=>closed});
    TestBed.configureTestingModule({imports:[CategoryManagement],providers:[provideRouter([]),
      {provide:Category,useValue:{findPage,deleteCategory:deleted,loadFromApi:vi.fn().mockResolvedValue(undefined)}},
      {provide:MatDialog,useValue:{open}},
      {provide:Notification,useValue:{success:vi.fn(),error:vi.fn()}},
    ]});
    component=TestBed.createComponent(CategoryManagement).componentInstance;
  });
  it('loads a page with server counts and total', async()=>{
    await component.reloadCategories();
    expect(findPage).toHaveBeenCalledWith(1,12);expect(component.total()).toBe(25);
    expect(component.categoriesWithCount()[0].count).toBe(2);
  });
  it('navigates and resets to page one on a size change', async()=>{
    component.totalPages.set(3);component.changePage(2);expect(findPage).toHaveBeenLastCalledWith(2,12);
    await Promise.resolve();component.changePageSize(24);expect(findPage).toHaveBeenLastCalledWith(1,24);
  });
  it('ignores stale responses',async()=>{
    let resolve!: (value:CategoryPage)=>void;
    findPage.mockImplementationOnce(()=>new Promise(done=>resolve=done));
    const old=component.reloadCategories();await component.reloadCategories();
    resolve({...page,total:99,items:[]});await old;
    expect(component.total()).toBe(25);expect(component.categoriesWithCount()).toEqual([item]);
  });
  it('blocks deleting a category that contains clothing',()=>{
    component.confirmDelete(item);expect(open).not.toHaveBeenCalled();expect(deleted).not.toHaveBeenCalled();
  });
  it('reloads and accepts a corrected page after deleting the last entry',async()=>{
    component.page.set(3);findPage.mockResolvedValue({...page,total:24,page:2,totalPages:2});
    component.confirmDelete({...item,count:0});closed.next(true);
    await vi.waitFor(()=>expect(component.page()).toBe(2));expect(deleted).toHaveBeenCalledWith('one');
  });
  it('reloads the first page after creating a category',async()=>{
    component.page.set(3);await component.openCreateDialog();closed.next({action:'created'});
    await vi.waitFor(()=>expect(findPage).toHaveBeenCalledWith(1,12));
  });
  it('shows a load error and discards responses after destruction',async()=>{
    findPage.mockRejectedValueOnce(new Error('Network'));await component.reloadCategories();expect(component.error()).toBeTruthy();
    let resolve!: (value:CategoryPage)=>void;
    findPage.mockImplementationOnce(()=>new Promise(done=>resolve=done));
    const pending=component.reloadCategories();component.ngOnDestroy();resolve(page);await pending;
    expect(component.total()).toBe(0);
  });
});
