import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth, authErrorMessage } from '../../services/auth';
import { Notification } from '../../../../services/notification';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-login',
  styleUrls: ['../../auth-brand.scss', '../../auth-shared.scss', './login.scss'],
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly notification = inject(Notification);
  private readonly fb = inject(FormBuilder);
  readonly form = this.fb.nonNullable.group({
    identifier: ['', [Validators.required, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
  });
  readonly saving = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);
  async submit(): Promise<void> {
    if (this.saving()) return;
    this.error.set(''); this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.saving.set(true);
    try {
      const values = this.form.getRawValue();
      const user = await this.auth.login(values.identifier, values.password);
      this.form.controls.password.reset();
      this.notification.success(`¡Qué gusto verte, ${user.firstName}!`);
      await this.router.navigateByUrl('/wardrobe');
    } catch (error) { this.error.set(authErrorMessage(error)); }
    finally { this.saving.set(false); }
  }
}
