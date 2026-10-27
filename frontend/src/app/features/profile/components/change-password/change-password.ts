import { Component, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Auth, authErrorMessage } from '../../../auth/services/auth';
import { Notification } from '../../../../services/notification';

@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule],
  templateUrl: './change-password.html',
  styleUrl: './change-password.scss',
})
export class ChangePassword {
  private readonly auth = inject(Auth);
  private readonly fb = inject(FormBuilder);
  private readonly notification = inject(Notification);
  readonly disabled = input(false);
  readonly busyChange = output<boolean>();
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly showPasswords = signal(false);
  readonly form = this.fb.nonNullable.group({
    currentPassword: ['', [Validators.required, Validators.maxLength(128)]],
    newPassword: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(128)]],
    confirmPassword: ['', [Validators.required, Validators.maxLength(128)]],
  }, {validators: control => {
    const {currentPassword, newPassword, confirmPassword} = control.value;
    const mismatch = newPassword !== confirmPassword;
    const unchanged = !!newPassword && currentPassword === newPassword;
    return mismatch || unchanged ? {...(mismatch ? {passwordMismatch: true} : {}), ...(unchanged ? {passwordUnchanged: true} : {})} : null;
  }});

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.success.set(''));
  }
  async submit(): Promise<void> {
    if (this.busy() || this.disabled()) return;
    this.error.set(''); this.success.set(''); this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true); this.busyChange.emit(true);
    try {
      await this.auth.changePassword(this.form.getRawValue());
      this.form.reset(); this.showPasswords.set(false);
      this.success.set('Tu contraseña se actualizó correctamente. Las demás sesiones de tu cuenta se cerraron.');
      this.notification.success('Contraseña actualizada.');
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error?.field === 'currentPassword' && typeof error.error.message === 'string') {
        this.form.controls.currentPassword.setErrors({server: error.error.message});
      } else { this.error.set(authErrorMessage(error)); }
    } finally { this.busy.set(false); this.busyChange.emit(false); }
  }
}
