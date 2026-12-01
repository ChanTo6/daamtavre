import { TestBed } from '@angular/core/testing';
import { UrlTree } from '@angular/router';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { guestGuard } from './guest-guard';
import { AuthService } from '../services/auth';
import { environment } from '../../../environments/environment';

describe('guestGuard', () => {
  let authService: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
    });
    authService = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  function runGuard() {
    return TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
  }

  it('allows navigation when not authenticated', () => {
    expect(runGuard()).toBe(true);
  });

  it('redirects to dashboard when already authenticated', () => {
    authService.login({ email: 'a@b.com', password: 'password123' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush({ userId: '1', email: 'a@b.com', displayName: 'A' });

    const result = runGuard();
    expect((result as UrlTree).toString()).toContain('/dashboard');
  });
});
