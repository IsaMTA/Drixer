import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OutfitGenerator } from './outfit-generator';

describe('OutfitGenerator', () => {
  let component: OutfitGenerator;
  let fixture: ComponentFixture<OutfitGenerator>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OutfitGenerator],
    }).compileComponents();

    fixture = TestBed.createComponent(OutfitGenerator);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
