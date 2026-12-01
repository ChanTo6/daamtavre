import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { errorInterceptor } from './error-interceptor';
import { AuthService } from '../services/auth';
import { environment } from '../../../environments/environment';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  it('clears the session and redirects to login on a 401', () => {
    authService.login({ email: 'a@b.com', password: 'password123' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush({ userId: '1', email: 'a@b.com', displayName: 'A' });
    expect(authService.isAuthenticated()).toBe(true);

    const navigateSpy = vi.spyOn(router, 'navigate');

    http.get(`${environment.apiUrl}/projects`).subscribe({ error: () => {} });
    httpMock.expectOne(`${environment.apiUrl}/projects`).flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(authService.isAuthenticated()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledWith(['/auth/login'], expect.anything());
  });

  it('passes through non-401 errors without touching the session', () => {
    authService.login({ email: 'a@b.com', password: 'password123' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush({ userId: '1', email: 'a@b.com', displayName: 'A' });

    http.get(`${environment.apiUrl}/projects`).subscribe({ error: () => {} });
    httpMock.expectOne(`${environment.apiUrl}/projects`).flush('Server error', { status: 500, statusText: 'Server Error' });

    expect(authService.isAuthenticated()).toBe(true);
  });
});
