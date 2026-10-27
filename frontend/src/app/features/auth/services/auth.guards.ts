import { inject } from '@angular/core';
import { CanActivateFn, CanActivateChildFn, Router } from '@angular/router';
import { Auth } from './auth';

export const requireSession: CanActivateFn & CanActivateChildFn = async () => {
  const auth = inject(Auth); const router = inject(Router);
  try { await auth.restore(); } catch { return router.createUrlTree(['/login']); }
  return auth.user() ? true : router.createUrlTree(['/login']);
};
export const guestOnly: CanActivateFn = async () => {
  const auth = inject(Auth); const router = inject(Router);
  try { await auth.restore(); } catch { return true; }
  return auth.user() ? router.createUrlTree(['/wardrobe']) : true;
};
