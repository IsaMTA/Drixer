import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { Auth } from './auth';
import { requireSession, guestOnly } from './auth.guards';

describe('Session route guards', () => {
  const user = signal<unknown>(null);
  beforeEach(() => {
    user.set(null);
    TestBed.configureTestingModule({providers: [provideRouter([]), {provide: Auth, useValue: {user, restore: async () => {}}}]});
  });
  it('redirects an anonymous user to login before rendering private views', async () => {
    const result = await TestBed.runInInjectionContext(() => requireSession({} as never, {} as never));
    expect(TestBed.inject(Router).serializeUrl(result as never)).toBe('/login');
  });
  it('lets a signed-in user access private views', async () => {
    user.set({id: 'alice'});
    expect(await TestBed.runInInjectionContext(() => requireSession({} as never, {} as never))).toBe(true);
  });
  it('keeps anonymous users on login/signup and redirects active sessions to their wardrobe', async () => {
    expect(await TestBed.runInInjectionContext(() => guestOnly({} as never, {} as never))).toBe(true);
    user.set({id: 'alice'});
    const result = await TestBed.runInInjectionContext(() => guestOnly({} as never, {} as never));
    expect(TestBed.inject(Router).serializeUrl(result as never)).toBe('/wardrobe');
  });
});
