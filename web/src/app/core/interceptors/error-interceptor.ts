import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth';
import { ToastService } from '../services/toast.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Only treat a 401 as "your session just died" if we thought we had one. Without
      // this guard, the startup /auth/me probe (expected to 401 for anonymous visitors)
      // would bounce every logged-out visit to /auth/login before the app even renders.
      if (error.status === 401 && authService.isAuthenticated()) {
        authService.clearSession();
        router.navigate(['/auth/login'], {
          queryParams: { returnUrl: router.routerState.snapshot.url },
        });
      } else if (error.status === 0) {
        // No response at all (offline, DNS failure, CORS misconfig) - components have no
        // way to distinguish this from "the server returned an empty body", so without a
        // global fallback the user just sees a stuck spinner with no explanation.
        toast.show("Can't reach the server. Check your connection and try again.", 'error');
      } else if (error.status >= 500) {
        // 4xx errors are left to individual components, which often have more specific,
        // actionable copy (validation messages, "not found" states, permission explanations)
        // than a generic interceptor could provide. 5xx is always unexpected from the
        // client's perspective, so a generic fallback is better than failing silently.
        toast.show('Something went wrong on our end. Please try again.', 'error');
      }
      return throwError(() => error);
    }),
  );
};
