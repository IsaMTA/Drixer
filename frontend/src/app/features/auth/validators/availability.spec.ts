import { FormControl } from '@angular/forms';
import { Subject, of, throwError } from 'rxjs';
import { Auth } from '../services/auth';
import { availabilityValidator } from './availability';

describe('Availability validation', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it('waits for typing to settle and reports an existing value', async () => {
    const availability = vi.fn(() => of({available: false}));
    const control = new FormControl('existing', {asyncValidators: availabilityValidator({availability} as unknown as Auth, 'username')});
    expect(control.pending).toBe(true);
    await vi.advanceTimersByTimeAsync(399);
    expect(availability).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(control.hasError('taken')).toBe(true);
  });
  it('cancels validation for old input and does not show its obsolete error', async () => {
    const oldResult = new Subject<{available: boolean}>();
    const availability = vi.fn().mockReturnValueOnce(oldResult).mockReturnValue(of({available: true}));
    const control = new FormControl('oldname', {asyncValidators: availabilityValidator({availability} as unknown as Auth, 'username')});
    await vi.advanceTimersByTimeAsync(400);
    control.setValue('newname');
    await vi.advanceTimersByTimeAsync(400);
    oldResult.next({available: false});
    expect(control.valid).toBe(true);
    expect(control.errors).toBeNull();
  });
  it('distinguishes a server failure from availability', async () => {
    const availability = vi.fn(() => throwError(() => new Error('offline')));
    const control = new FormControl('user', {asyncValidators: availabilityValidator({availability} as unknown as Auth, 'username')});
    await vi.advanceTimersByTimeAsync(400);
    expect(control.hasError('availabilityFailed')).toBe(true);
    expect(control.valid).toBe(false);
  });

  it('uses the profile-specific check so the current account can keep its own identifier', async () => {
    const profileAvailability = vi.fn(() => of({available: true}));
    const availability = vi.fn(() => of({available: false}));
    const control = new FormControl('myusername', {asyncValidators: availabilityValidator({availability, profileAvailability} as unknown as Auth, 'username', true)});
    await vi.advanceTimersByTimeAsync(400);
    expect(control.valid).toBe(true);
    expect(profileAvailability).toHaveBeenCalledWith('username', 'myusername');
    expect(availability).not.toHaveBeenCalled();
  });

  it('skips requests for the saved value, including when an edited value is reverted', async () => {
    const profileAvailability = vi.fn(() => of({available: true}));
    const control = new FormControl('alice', {asyncValidators: availabilityValidator(
      {profileAvailability} as unknown as Auth, 'username', true, () => 'alice')});
    expect(control.valid).toBe(true);
    expect(profileAvailability).not.toHaveBeenCalled();
    control.setValue('alice_new');
    await vi.advanceTimersByTimeAsync(400);
    expect(profileAvailability).toHaveBeenCalledOnce();
    control.setValue('alice');
    await vi.advanceTimersByTimeAsync(400);
    expect(control.valid).toBe(true);
    expect(profileAvailability).toHaveBeenCalledOnce();
  });

  it('cancels an obsolete lookup when the original value is restored', async () => {
    const result = new Subject<{available: boolean}>();
    const profileAvailability = vi.fn(() => result);
    const control = new FormControl('changed', {asyncValidators: availabilityValidator(
      {profileAvailability} as unknown as Auth, 'username', true, () => 'alice')});
    await vi.advanceTimersByTimeAsync(400);
    control.setValue('alice');
    result.next({available: false});
    expect(control.valid).toBe(true);
    expect(control.errors).toBeNull();
  });
});
