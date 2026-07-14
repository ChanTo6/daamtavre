import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Observable, catchError, firstValueFrom, map, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, LoginRequest, RegisterRequest } from '../models/auth-models';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly _currentUser = signal<AuthResponse | null>(null);
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this._currentUser() !== null);

  login(payload: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/login`, payload)
      .pipe(tap((res) => this._currentUser.set(res)));
  }

  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/register`, payload)
      .pipe(tap((res) => this._currentUser.set(res)));
  }

  logout(): void {
    this.clearSession();
    this.http.post(`${environment.apiUrl}/auth/logout`, {}).subscribe();
  }

  /** Clears local session state without calling the server (used when a 401 indicates the session is already gone). */
  clearSession(): void {
    this._currentUser.set(null);
  }

  /** Called once at app startup to rehydrate session state from the auth cookie. */
  refreshSession(): Promise<void> {
    if (!this.isBrowser) {
      // SSR renders an app shell only (see app.routes.server.ts) and has no
      // cookie jar of its own, so there is no session to recover here.
      return Promise.resolve();
    }
    return firstValueFrom(
      this.http.get<AuthResponse>(`${environment.apiUrl}/auth/me`).pipe(
        tap((res) => this._currentUser.set(res)),
        catchError(() => {
          this._currentUser.set(null);
          return of(null);
        }),
        map(() => void 0),
      ),
    );
  }
}
