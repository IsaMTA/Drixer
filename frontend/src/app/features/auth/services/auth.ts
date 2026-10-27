import { DestroyRef, Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../../../config/api.config';
import { SessionContext, UserProfile } from './session-context';

export interface RegisterInput {
  email: string; username: string; password: string; firstName: string; lastName?: string;
  birthday: string; phone: string; avatarUrl?: string | null;
}
export type UpdateProfileInput = Partial<Omit<RegisterInput, 'password'>>;
export interface ChangePasswordInput {
  currentPassword: string; newPassword: string; confirmPassword: string;
}
export function authErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No pudimos conectar con Drixer. Comprueba tu conexión e intenta nuevamente.';
    if ([401, 409, 429].includes(error.status) && typeof error.error?.message === 'string') return error.error.message;
    if (error.status === 400) return 'Revisa los campos del formulario e intenta nuevamente.';
  }
  return 'No pudimos completar la solicitud. Intenta nuevamente.';
}
@Injectable({providedIn: 'root'})
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly context = inject(SessionContext);
  private readonly router = inject(Router);
  readonly user = this.context.user.asReadonly();
  private checked = false;
  private restoring: Promise<void> | null = null;
  private readonly channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('drixer-session') : null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.channel?.close());
    if (this.channel) this.channel.onmessage = () => {
      this.context.clear(); this.checked = false;
      void this.router.navigateByUrl('/login');
    };
  }
  async restore(): Promise<void> {
    if (this.checked && this.user()) return;
    if (this.restoring) return this.restoring;
    this.restoring = this.restoreSession();
    try { await this.restoring; } finally { this.restoring = null; }
  }
  private async restoreSession(): Promise<void> {
    try {
      const user = await firstValueFrom(this.http.get<UserProfile>(`${API_URL}/auth/me`));
      this.context.setUser(user); this.checked = true;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) { this.context.clear(); this.checked = false; return; }
      throw error;
    }
  }
  availability(field: 'email' | 'username', value: string) {
    return this.http.get<{available: boolean}>(`${API_URL}/auth/availability`, {params: {field, value: value.trim().toLowerCase()}});
  }
  profileAvailability(field: 'email' | 'username', value: string) {
    return this.http.get<{available: boolean}>(`${API_URL}/auth/me/availability`, {params: {field, value: value.trim().toLowerCase()}});
  }
  async updateProfile(input: UpdateProfileInput): Promise<UserProfile> {
    const user = await firstValueFrom(this.http.patch<UserProfile>(`${API_URL}/auth/me`, input));
    this.context.setUser(user);
    return user;
  }
  async changePassword(input: ChangePasswordInput): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${API_URL}/auth/me/password`, input));
    this.context.revision.update(value => value + 1);
    this.channel?.postMessage('changed');
  }
  async register(input: RegisterInput): Promise<UserProfile> {
    const user = await firstValueFrom(this.http.post<UserProfile>(`${API_URL}/auth/register`, input));
    this.context.setUser(user); this.checked = true; this.channel?.postMessage('changed');
    return user;
  }
  async login(identifier: string, password: string): Promise<UserProfile> {
    const user = await firstValueFrom(this.http.post<UserProfile>(`${API_URL}/auth/login`, {identifier: identifier.trim(), password}));
    this.context.setUser(user); this.checked = true; this.channel?.postMessage('changed');
    return user;
  }
  async logout(): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${API_URL}/auth/logout`, {}));
    this.context.clear(); this.checked = false; this.channel?.postMessage('changed');
    await this.router.navigateByUrl('/login');
  }
}
