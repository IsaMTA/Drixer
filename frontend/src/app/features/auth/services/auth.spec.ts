import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { API_URL } from '../../../config/api.config';
import { Auth } from './auth';
import { authInterceptor } from './auth.interceptor';
import { SessionContext, UserProfile } from './session-context';
import { Wardrobe } from '../../wardrobe/services/wardrobe';

describe('Authentication and session isolation', () => {
  let auth: Auth;
  let http: HttpTestingController;
  let context: SessionContext;
  const user: UserProfile = {id: 'a', email: 'a@example.test', username: 'alice', firstName: 'Alice',
    lastName: null, birthday: '1990-01-01', phone: '5512345678', avatarUrl: null, createdAt: ''};
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()]});
    auth = TestBed.inject(Auth); http = TestBed.inject(HttpTestingController); context = TestBed.inject(SessionContext);
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });
  afterEach(() => http.verify());

  it('logs in with a shared identifier and sends cookie credentials', async () => {
    const pending = auth.login('  Alice  ', 'a long passphrase');
    const request = http.expectOne(`${API_URL}/auth/login`);
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-Drixer-Client')).toBe('web');
    expect(request.request.body.identifier).toBe('Alice');
    request.flush(user); await pending;
    expect(auth.user()?.id).toBe('a');
  });

  it('clears private cached collections on logout', async () => {
    context.setUser(user);
    const wardrobe = TestBed.inject(Wardrobe);
    const loaded = wardrobe.loadFromApi();
    http.expectOne(`${API_URL}/clothing-items`).flush([{id: 'private-a'}]); await loaded;
    expect(wardrobe.items().length).toBe(1);
    const pending = auth.logout();
    http.expectOne(`${API_URL}/auth/logout`).flush(null); await pending;
    expect(auth.user()).toBeNull();
    expect(wardrobe.items()).toEqual([]);
  });

  it('updates the current profile without clearing that account\'s wardrobe', async () => {
    context.setUser(user);
    const wardrobe = TestBed.inject(Wardrobe);
    const loaded = wardrobe.loadFromApi();
    http.expectOne(`${API_URL}/clothing-items`).flush([{id: 'private-a'}]); await loaded;
    const revision = context.revision();
    const pending = auth.updateProfile({firstName: 'Alicia'});
    const request = http.expectOne(`${API_URL}/auth/me`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({firstName: 'Alicia'});
    request.flush({...user, firstName: 'Alicia'}); await pending;
    expect(auth.user()?.firstName).toBe('Alicia');
    expect(context.revision()).toBe(revision);
    expect(wardrobe.items().length).toBe(1);
  });

  it('checks profile availability through the authenticated endpoint', () => {
    auth.profileAvailability('username', ' Alice ').subscribe();
    const request = http.expectOne(req => req.url === `${API_URL}/auth/me/availability`);
    expect(request.request.params.get('value')).toBe('alice');
    expect(request.request.withCredentials).toBe(true);
    request.flush({available: true});
  });

  it('renews the session scope after changing the password without logging out the current user', async () => {
    context.setUser(user);
    const revision = context.revision();
    const input = {currentPassword: 'previous test passphrase', newPassword: 'new test passphrase 2026', confirmPassword: 'new test passphrase 2026'};
    const pending = auth.changePassword(input);
    const request = http.expectOne(`${API_URL}/auth/me/password`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual(input);
    request.flush(null); await pending;
    expect(auth.user()?.id).toBe(user.id);
    expect(context.revision()).toBeGreaterThan(revision);
  });

  it('rejects in-flight data from the previous account after switching users', async () => {
    context.setUser(user);
    const wardrobe = TestBed.inject(Wardrobe);
    const pending = wardrobe.loadFromApi();
    const assertion = expect(pending).rejects.toMatchObject({status: 499});
    const request = http.expectOne(`${API_URL}/clothing-items`);
    context.setUser({...user, id: 'b', username: 'bob'});
    request.flush([{id: 'private-a'}]);
    await assertion;
    expect(wardrobe.items()).toEqual([]);
  });

  it('returns to login when a protected API rejects an expired session', async () => {
    context.setUser(user);
    const pending = TestBed.inject(Wardrobe).loadFromApi();
    const assertion = expect(pending).rejects.toMatchObject({status: 401});
    http.expectOne(`${API_URL}/clothing-items`).flush({}, {status: 401, statusText: 'Unauthorized'});
    await assertion;
    expect(context.user()).toBeNull();
    expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledWith('/login');
  });
});
