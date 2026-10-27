import { AsyncValidatorFn } from '@angular/forms';
import { catchError, map, of, switchMap, timer } from 'rxjs';
import { Auth } from '../services/auth';

export function availabilityValidator(auth: Auth, field: 'email' | 'username', forProfile = false,
  savedValue?: () => string | undefined): AsyncValidatorFn {
  return control => {
    const normalize = (value: unknown) => String(value ?? '').trim().toLowerCase();
    if (savedValue && normalize(control.value) === normalize(savedValue())) return of(null);
    return timer(400).pipe(
    switchMap(() => forProfile ? auth.profileAvailability(field, String(control.value)) : auth.availability(field, String(control.value))),
    map(result => result.available ? null : {taken: true}),
    catchError(() => of({availabilityFailed: true})),
    );
  };
}
