import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WardrobeForm } from './wardrobe-form';

describe('WardrobeForm', () => {
  let component: WardrobeForm;
  let fixture: ComponentFixture<WardrobeForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WardrobeForm],
    }).compileComponents();

    fixture = TestBed.createComponent(WardrobeForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
