import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Auth } from '../../../auth/services/auth';
import { Notification } from '../../../../services/notification';
import { ChangePassword } from './change-password';

describe('ChangePassword', () => {
  let fixture: ComponentFixture<ChangePassword>;
  let component: ChangePassword;
  const changePassword = vi.fn(async () => {});
  const values = {currentPassword: 'old test passphrase', newPassword: 'new test passphrase', confirmPassword: 'new test passphrase'};
  beforeEach(async () => {
    changePassword.mockReset(); changePassword.mockResolvedValue(undefined);
    await TestBed.configureTestingModule({imports: [ChangePassword], providers: [
      {provide: Auth, useValue: {changePassword}}, {provide: Notification, useValue: {success: vi.fn()}},
    ]}).compileComponents();
    fixture = TestBed.createComponent(ChangePassword); component = fixture.componentInstance;
    await fixture.whenStable();
  });
  it('requires the current password and matching, different new passwords', async () => {
    await component.submit();
    component.form.setValue({...values, confirmPassword: 'different confirmation'});
    await component.submit();
    expect(component.form.hasError('passwordMismatch')).toBe(true);
    component.form.setValue({currentPassword: values.currentPassword, newPassword: values.currentPassword, confirmPassword: values.currentPassword});
    await component.submit();
    expect(component.form.hasError('passwordUnchanged')).toBe(true);
    expect(changePassword).not.toHaveBeenCalled();
  });
  it('clears all password fields after a successful change', async () => {
    component.form.setValue(values); component.showPasswords.set(true);
    const busy: boolean[] = []; component.busyChange.subscribe(value => busy.push(value));
    await component.submit();
    expect(changePassword).toHaveBeenCalledWith(values);
    expect(component.form.getRawValue()).toEqual({currentPassword: '', newPassword: '', confirmPassword: ''});
    expect(component.showPasswords()).toBe(false);
    expect(component.success()).toContain('se actualizó');
    expect(busy).toEqual([true, false]);
  });
  it('shows an incorrect-current-password error without clearing the draft', async () => {
    changePassword.mockRejectedValueOnce(new HttpErrorResponse({status: 400, error: {field: 'currentPassword', message: 'La contraseña actual no es correcta.'}}));
    component.form.setValue(values); await component.submit();
    expect(component.form.controls.currentPassword.hasError('server')).toBe(true);
    expect(component.form.controls.newPassword.value).toBe(values.newPassword);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('La contraseña actual no es correcta.');
    expect(component.busy()).toBe(false);
  });
  it('does not submit while a profile operation disables the panel', async () => {
    fixture.componentRef.setInput('disabled', true);
    component.form.setValue(values); await component.submit();
    expect(changePassword).not.toHaveBeenCalled();
  });
  it('does not submit a second request while the first is running', async () => {
    let finish!: () => void;
    changePassword.mockImplementationOnce(() => new Promise<void>(resolve => {finish = resolve;}));
    component.form.setValue(values);
    const first = component.submit();
    await component.submit();
    expect(changePassword).toHaveBeenCalledOnce();
    finish(); await first;
    expect(component.busy()).toBe(false);
  });
});
