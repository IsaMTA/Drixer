import { ChangePassword } from '../../components/change-password/change-password';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth, authErrorMessage } from '../../../auth/services/auth';
import { availabilityValidator } from '../../../auth/validators/availability';
import { prepareAvatar } from '../../../auth/utils/avatar';
import { Notification } from '../../../../services/notification';

@Component({
  imports: [ReactiveFormsModule, RouterLink, ChangePassword],
  selector: 'app-profile',
  styleUrl: './profile.scss',
  templateUrl: './profile.html',
})
export class Profile implements OnInit {
  private readonly auth = inject(Auth);
  private readonly fb = inject(FormBuilder);
  private readonly notification = inject(Notification);
  readonly user = this.auth.user;
  readonly saving = signal(false);
  readonly changingPassword = signal(false);
  readonly loggingOut = signal(false);
  readonly processingPhoto = signal(false);
  readonly error = signal('');
  readonly logoutError = signal('');
  readonly avatarError = signal('');
  readonly avatar = signal<string | null>(null);
  readonly photoChanged = computed(() => this.avatar() !== (this.user()?.avatarUrl ?? null));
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
    email: this.fb.nonNullable.control('', {validators: [Validators.required, Validators.email, Validators.maxLength(254)],
      asyncValidators: [availabilityValidator(this.auth, 'email', true, () => this.user()?.email)]}),
    username: this.fb.nonNullable.control('', {validators: [Validators.required, Validators.minLength(3), Validators.maxLength(30), Validators.pattern(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)],
      asyncValidators: [availabilityValidator(this.auth, 'username', true, () => this.user()?.username)]}),
    birthday: ['', [Validators.required, this.birthdayValidator]],
    phone: ['', [Validators.required, Validators.maxLength(25), this.phoneValidator]],
  });

  private readonly draft = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  ngOnInit(): void { this.reset(); }
  reset(): void {
    const profile = this.user();
    if (!profile || this.saving() || this.loggingOut() || this.processingPhoto() || this.changingPassword()) return;
    this.form.reset({firstName: profile.firstName, lastName: profile.lastName ?? '', email: profile.email,
      username: profile.username, birthday: profile.birthday.slice(0, 10), phone: profile.phone});
    this.avatar.set(profile.avatarUrl);
    this.error.set(''); this.avatarError.set('');
  }
  identifierChanged(field: 'email' | 'username'): boolean {
    return this.draft()[field] !== (this.user()?.[field] ?? '');
  }
  retryAvailability(field: 'email' | 'username'): void { this.form.controls[field].updateValueAndValidity(); }
  async selectPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement; const file = input.files?.[0];
    if (!file || this.saving() || this.loggingOut() || this.processingPhoto() || this.changingPassword()) return;
    this.processingPhoto.set(true); this.avatarError.set('');
    try { this.avatar.set(await prepareAvatar(file)); }
    catch (error) { this.avatarError.set(error instanceof Error ? error.message : 'No pudimos procesar la foto.'); }
    finally { input.value = ''; this.processingPhoto.set(false); }
  }
  async save(): Promise<void> {
    if (this.saving() || this.loggingOut() || this.processingPhoto() || this.changingPassword() || this.form.pending) return;
    this.error.set(''); this.form.markAllAsTouched();
    if (this.form.invalid || (!this.form.dirty && !this.photoChanged())) return;
    const values = this.form.getRawValue();
    this.saving.set(true);
    try {
      await this.auth.updateProfile({...values, email: values.email.trim().toLowerCase(), username: values.username.toLowerCase(), avatarUrl: this.avatar()});
      // Reset after releasing the save lock so the saved response becomes the next baseline.
      this.saving.set(false);
      this.reset();
      this.notification.success('Tu perfil se actualizó correctamente.');
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409 && ['email', 'username'].includes(error.error?.field)) {
        this.form.controls[error.error.field as 'email' | 'username'].setErrors({taken: true});
      }
      this.error.set(authErrorMessage(error));
    } finally { this.saving.set(false); }
  }
  async logout(): Promise<void> {
    if (this.saving() || this.loggingOut() || this.processingPhoto() || this.changingPassword()) return;
    this.loggingOut.set(true); this.logoutError.set('');
    try { await this.auth.logout(); }
    catch (error) { this.logoutError.set(authErrorMessage(error)); }
    finally { this.loggingOut.set(false); }
  }
}
