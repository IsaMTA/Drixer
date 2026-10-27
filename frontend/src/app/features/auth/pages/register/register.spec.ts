import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Register } from './register';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Auth } from '../../services/auth';
import { Notification } from '../../../../services/notification';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), {provide: Auth, useValue: {register: vi.fn(), availability: vi.fn(() => of({available: true}))}},
        {provide: Notification, useValue: {success: vi.fn()}}],
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps surname and photo optional but validates birthday and phone', () => {
    expect(component.form.controls.lastName.valid).toBe(true);
    expect(component.avatar()).toBeNull();
    component.form.controls.birthday.setValue('2999-01-01');
    component.form.controls.phone.setValue('invalid phone');
    expect(component.form.controls.birthday.invalid).toBe(true);
    expect(component.form.controls.phone.invalid).toBe(true);
  });

  it('does not submit while required fields or password confirmation are invalid', async () => {
    component.form.controls.password.setValue('a long passphrase');
    component.form.controls.confirmPassword.setValue('a different passphrase');
    await component.submit();
    expect(component.form.hasError('passwordMismatch')).toBe(true);
    expect(TestBed.inject(Auth).register).not.toHaveBeenCalled();
  });
});
