import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, ValidatorFn } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { Auth, authErrorMessage } from '../../services/auth';
import { availabilityValidator } from '../../validators/availability';
import { prepareAvatar } from '../../utils/avatar';
import { Notification } from '../../../../services/notification';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-register',
  styleUrls: ['../../auth-brand.scss', '../../auth-shared.scss', './register.scss'],
  templateUrl: './register.html',
})
export class Register {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly notification = inject(Notification);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly avatar = signal<string | null>(null);
  readonly avatarError = signal('');
  readonly processingPhoto = signal(false);
  readonly showPassword = signal(false);
  readonly today = new Date().toLocaleDateString('en-CA');
  private readonly birthdayValidator: ValidatorFn = control => {
    const value = String(control.value);
    const date = new Date(value + 'T00:00:00Z');
    return value && (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value
      || value < '1900-01-01' || value > this.today) ? {birthday: true} : null;
  };
  private readonly phoneValidator: ValidatorFn = control => {
    const value = String(control.value); const digits = value.replace(/\D/g, '');
    return value && (!/^\+?[0-9 ()-]+$/.test(value) || digits.length < 7 || digits.length > 15) ? {phone: true} : null;
  };
  readonly form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(60), Validators.pattern(/\S/)]],
    lastName: ['', Validators.maxLength(80)],
    email: this.fb.nonNullable.control('', {
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
      asyncValidators: [availabilityValidator(this.auth, 'email')],
    }),
    username: this.fb.nonNullable.control('', {
      validators: [Validators.required, Validators.minLength(3), Validators.maxLength(30), Validators.pattern(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)],
      asyncValidators: [availabilityValidator(this.auth, 'username')],
    }),
    birthday: ['', [Validators.required, this.birthdayValidator]],
    phone: ['', [Validators.required, Validators.maxLength(25), this.phoneValidator]],
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(128)]],
    confirmPassword: ['', Validators.required],
  }, {validators: control => control.get('password')?.value === control.get('confirmPassword')?.value ? null : {passwordMismatch: true}});

  retryAvailability(field: 'email' | 'username'): void { this.form.controls[field].updateValueAndValidity(); }
  async selectPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement; const file = input.files?.[0];
    if (!file || this.saving()) return;
    this.avatarError.set(''); this.processingPhoto.set(true);
    try { this.avatar.set(await prepareAvatar(file)); }
    catch (error) { this.avatarError.set(error instanceof Error ? error.message : 'No pudimos procesar la foto.'); }
    finally { input.value = ''; this.processingPhoto.set(false); }
  }
  async submit(): Promise<void> {
    if (this.saving() || this.processingPhoto()) return;
    this.error.set(''); this.form.markAllAsTouched();
    if (this.form.invalid || this.form.pending) return;
    this.saving.set(true);
    try {
      const {confirmPassword, ...input} = this.form.getRawValue();
      const user = await this.auth.register({...input, email: input.email.trim().toLowerCase(), username: input.username.toLowerCase(), avatarUrl: this.avatar()});
      this.form.controls.password.reset(); this.form.controls.confirmPassword.reset();
      this.notification.success(`¡Bienvenido a Drixer, ${user.firstName}! Tu guardarropa comienza aquí.`);
      await this.router.navigateByUrl('/wardrobe');
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409 && ['email', 'username'].includes(error.error?.field)) {
        this.form.controls[error.error.field as 'email' | 'username'].setErrors({taken: true});
      }
      this.error.set(authErrorMessage(error));
    } finally { this.saving.set(false); }
  }
}
