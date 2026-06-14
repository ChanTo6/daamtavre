import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TokenStorage } from '../services/token-storage';

export const authGuard: CanActivateFn = (route, state) => {
  const tokenStorage = inject(TokenStorage);
  const router = inject(Router);

  if (tokenStorage.hasToken()) {
    return true;
  }

  return router.createUrlTree(['/auth/login'], {
    queryParams: { returnUrl: state.url },
  });
};
