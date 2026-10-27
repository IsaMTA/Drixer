import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Login } from './login';
import { provideRouter } from '@angular/router';
import { Auth } from '../../services/auth';
import { Notification } from '../../../../services/notification';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), {provide: Auth, useValue: {login: vi.fn()}},
        {provide: Notification, useValue: {success: vi.fn()}}],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('requires both identifier and password before submitting', async () => {
    await component.submit();
    expect(TestBed.inject(Auth).login).not.toHaveBeenCalled();
    expect(component.form.touched).toBe(true);
  });
});
