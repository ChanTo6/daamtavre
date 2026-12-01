import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { authGuard } from './auth-guard';
import { AuthService } from '../services/auth';
import { environment } from '../../../environments/environment';

describe('authGuard', () => {
  let authService: AuthService;
  let router: Router;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
    });
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);
  });

  function runGuard() {
    return TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url: '/projects' } as never),
    );
  }

  it('allows navigation when authenticated', () => {
    authService.login({ email: 'a@b.com', password: 'password123' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush({ userId: '1', email: 'a@b.com', displayName: 'A' });

    expect(runGuard()).toBe(true);
  });

  it('redirects to login with returnUrl when not authenticated', () => {
    const result = runGuard() as UrlTree;
    const serialized = router.serializeUrl(result);
    expect(serialized).toContain('/auth/login');
    expect(serialized).toContain('returnUrl=%2Fprojects');
  });
});
