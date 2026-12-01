import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from './auth';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('starts unauthenticated', () => {
    expect(service.isAuthenticated()).toBe(false);
    expect(service.currentUser()).toBeNull();
  });

  it('sets currentUser and isAuthenticated on successful login', () => {
    service.login({ email: 'a@b.com', password: 'password123' }).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    req.flush({ userId: '1', email: 'a@b.com', displayName: 'A' });

    expect(service.isAuthenticated()).toBe(true);
    expect(service.currentUser()?.displayName).toBe('A');
  });

  it('sets currentUser on successful register', () => {
    service.register({ email: 'a@b.com', password: 'password123', displayName: 'A' }).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/register`);
    req.flush({ userId: '1', email: 'a@b.com', displayName: 'A' });

    expect(service.isAuthenticated()).toBe(true);
  });

  it('clearSession clears local state without calling the server', () => {
    service.login({ email: 'a@b.com', password: 'password123' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush({ userId: '1', email: 'a@b.com', displayName: 'A' });

    service.clearSession();

    expect(service.isAuthenticated()).toBe(false);
    httpMock.expectNone(`${environment.apiUrl}/auth/logout`);
  });

  it('logout clears local state and calls the server logout endpoint', () => {
    service.login({ email: 'a@b.com', password: 'password123' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush({ userId: '1', email: 'a@b.com', displayName: 'A' });

    service.logout();

    expect(service.isAuthenticated()).toBe(false);
    const req = httpMock.expectOne(`${environment.apiUrl}/auth/logout`);
    expect(req.request.method).toBe('POST');
    req.flush({});
  });

  it('refreshSession populates currentUser from /auth/me', async () => {
    const promise = service.refreshSession();
    httpMock.expectOne(`${environment.apiUrl}/auth/me`).flush({ userId: '1', email: 'a@b.com', displayName: 'A' });
    await promise;

    expect(service.isAuthenticated()).toBe(true);
  });

  it('refreshSession resolves to a logged-out state when /auth/me fails', async () => {
    const promise = service.refreshSession();
    httpMock.expectOne(`${environment.apiUrl}/auth/me`).flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    await promise;

    expect(service.isAuthenticated()).toBe(false);
  });
});
