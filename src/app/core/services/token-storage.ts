import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AuthResponse } from '../models/auth-models';

const AUTH_KEY = 'daamtavre_auth';

@Injectable({
  providedIn: 'root',
})
export class TokenStorage {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  getAuth(): AuthResponse | null {
    if (!this.isBrowser) {
      return null;
    }
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as AuthResponse;
    } catch {
      return null;
    }
  }

  setAuth(auth: AuthResponse): void {
    if (!this.isBrowser) {
      return;
    }
    localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  }

  getToken(): string | null {
    return this.getAuth()?.token ?? null;
  }

  clearToken(): void {
    if (!this.isBrowser) {
      return;
    }
    localStorage.removeItem(AUTH_KEY);
  }

  hasToken(): boolean {
    return this.getToken() !== null;
  }
}
