import {TestBed} from '@angular/core/testing';
import {WardrobePagination} from './wardrobe-pagination';

describe('WardrobePagination', () => {
  function create(page: number, total: number) {
    const fixture = TestBed.createComponent(WardrobePagination);
    fixture.componentRef.setInput('page',page); fixture.componentRef.setInput('pageSize',12); fixture.componentRef.setInput('total',total);
    fixture.detectChanges(); return fixture;
  }
  it('shows the correct range and active page', () => {
    const fixture = create(2,31);
    expect(fixture.nativeElement.textContent).toContain('Mostrando 13–24 de 31');
    expect(fixture.nativeElement.querySelector('[aria-current="page"]').textContent.trim()).toBe('2');
  });
  it('disables navigation at the edges and handles an empty wardrobe', () => {
    const fixture = create(1,0);
    expect(fixture.nativeElement.querySelector('[aria-label="Página anterior"]').disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('[aria-label="Página siguiente"]').disabled).toBe(true);
    expect(fixture.componentInstance.first()).toBe(0); expect(fixture.componentInstance.last()).toBe(0);
  });
  it('keeps the page button window bounded for large collections', () => {
    const fixture = create(80,1200);
    expect(fixture.componentInstance.visiblePages()).toEqual([78,79,80,81,82]);
    fixture.componentRef.setInput('page',100);
    expect(fixture.componentInstance.visiblePages()).toEqual([96,97,98,99,100]);
  });
  it('emits valid navigation and ignores clicks while loading', () => {
    const fixture = create(2,40); const emit = vi.spyOn(fixture.componentInstance.pageChange,'emit');
    fixture.componentInstance.goTo(3); expect(emit).toHaveBeenCalledWith(3);
    fixture.componentRef.setInput('disabled',true); fixture.componentInstance.goTo(1);
    expect(emit).toHaveBeenCalledTimes(1);
  });
});
