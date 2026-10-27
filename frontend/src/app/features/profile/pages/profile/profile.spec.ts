import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Profile } from './profile';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Auth } from '../../../auth/services/auth';
import { UpdateProfileInput } from '../../../auth/services/auth';
import { UserProfile } from '../../../auth/services/session-context';
import { of } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { Notification } from '../../../../services/notification';

describe('Profile', () => {
  let component: Profile;
  let fixture: ComponentFixture<Profile>;
  const sample: UserProfile = {id: 'alice', email: 'alice@example.test', username: 'alice', firstName: 'Alice',
    lastName: null, birthday: '1990-06-15T00:00:00.000Z', phone: '5512345678', avatarUrl: null, createdAt: ''};
  const user = signal<UserProfile | null>(null);
  const updateProfile = vi.fn(async (input: UpdateProfileInput) => {
    const saved: UserProfile = {...user()!, ...input,
      lastName: input.lastName === undefined ? user()!.lastName : input.lastName || null};
    user.set(saved); return saved;
  });
  const logout = vi.fn(async () => {});
  const profileAvailability = vi.fn(() => of({available: true}));

  beforeEach(async () => {
    user.set({...sample}); updateProfile.mockClear(); logout.mockClear(); profileAvailability.mockReset();
    profileAvailability.mockReturnValue(of({available: true}));
    await TestBed.configureTestingModule({
      imports: [Profile],
      providers: [provideRouter([]), {provide: Auth, useValue: {user, updateProfile, profileAvailability, logout}},
        {provide: Notification, useValue: {success: vi.fn()}}],
    }).compileComponents();

    fixture = TestBed.createComponent(Profile);
    component = fixture.componentInstance;
    await fixture.whenStable();
    await vi.waitFor(() => expect(component.form.pending).toBe(false));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('prefills editable information, preserving the date without timezone shifts', () => {
    expect(component.form.getRawValue()).toMatchObject({firstName: 'Alice', lastName: '', email: sample.email,
      username: sample.username, birthday: '1990-06-15', phone: sample.phone});
    expect(component.form.valid).toBe(true);
    expect(component.form.pristine).toBe(true);
  });

  it('starts without availability requests or availability messages', () => {
    fixture.detectChanges();
    expect(profileAvailability).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#profile-email-help').textContent.trim()).toBe('');
    expect(fixture.nativeElement.querySelector('#profile-username-help').textContent.trim()).toBe('');
  });

  it('hides availability again after restoring the saved value even if the field is dirty', async () => {
    component.form.controls.username.setValue('alice_new'); component.form.markAsDirty();
    await vi.waitFor(() => expect(component.form.pending).toBe(false));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#profile-username-help').textContent).toContain('Puedes usar este usuario.');
    const calls = profileAvailability.mock.calls.length;
    component.form.controls.username.setValue(sample.username);
    fixture.detectChanges();
    expect(component.form.dirty).toBe(true);
    expect(profileAvailability).toHaveBeenCalledTimes(calls);
    expect(fixture.nativeElement.querySelector('#profile-username-help').textContent.trim()).toBe('');
  });

  it('persists edits and resets the saved baseline', async () => {
    component.form.controls.firstName.setValue('Alicia'); component.form.markAsDirty();
    await component.save();
    expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({firstName: 'Alicia', email: sample.email, username: sample.username}));
    expect(user()?.firstName).toBe('Alicia');
    expect(component.form.pristine).toBe(true);
  });

  it('keeps the draft and stored profile unchanged after a server error', async () => {
    updateProfile.mockRejectedValueOnce(new HttpErrorResponse({status: 500}));
    component.form.controls.firstName.setValue('Alicia'); component.form.markAsDirty();
    await component.save();
    expect(component.form.controls.firstName.value).toBe('Alicia');
    expect(user()?.firstName).toBe('Alice');
    expect(component.error()).toBeTruthy();
  });

  it('rejects an identifier taken by another user before saving', async () => {
    profileAvailability.mockReturnValue(of({available: false}));
    component.form.controls.username.setValue('taken'); component.form.markAsDirty();
    await vi.waitFor(() => expect(component.form.controls.username.hasError('taken')).toBe(true));
    await component.save();
    expect(updateProfile).not.toHaveBeenCalled();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Este usuario ya está en uso.');
  });

  it('discards unsaved text and photo edits', () => {
    component.form.controls.firstName.setValue('Draft'); component.form.markAsDirty();
    component.avatar.set('data:image/png;base64,AAAA');
    component.reset();
    expect(component.form.controls.firstName.value).toBe('Alice');
    expect(component.avatar()).toBeNull();
    expect(component.form.pristine).toBe(true);
  });

  it('closes the session from the profile', async () => {
    await component.logout();
    expect(logout).toHaveBeenCalledOnce();
    expect(component.loggingOut()).toBe(false);
  });
});
