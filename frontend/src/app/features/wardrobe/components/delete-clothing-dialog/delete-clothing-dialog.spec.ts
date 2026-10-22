import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DeleteClothingDialog } from './delete-clothing-dialog';

describe('DeleteClothingDialog', () => {
  let component: DeleteClothingDialog;
  let fixture: ComponentFixture<DeleteClothingDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteClothingDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(DeleteClothingDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
