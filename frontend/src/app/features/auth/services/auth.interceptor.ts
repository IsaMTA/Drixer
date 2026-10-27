import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, map, throwError } from 'rxjs';
import { API_URL } from '../../../config/api.config';
import { SessionContext } from './session-context';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(API_URL + '/')) return next(request);
  const context = inject(SessionContext);
  const router = inject(Router);
  const revision = context.revision();
  return next(request.clone({withCredentials: true, setHeaders: {'X-Drixer-Client': 'web'}})).pipe(
    map(event => {
      if (event instanceof HttpResponse && revision !== context.revision()) {
        throw new HttpErrorResponse({status: 499, statusText: 'La sesión cambió.'});
      }
      return event;
    }),
    catchError(error => {
      if (error instanceof HttpErrorResponse && error.status === 401 && revision === context.revision()
        && !request.url.startsWith(`${API_URL}/auth/`)) {
        context.clear(); void router.navigateByUrl('/login');
      }
      return throwError(() => error);
    }),
  );
};
