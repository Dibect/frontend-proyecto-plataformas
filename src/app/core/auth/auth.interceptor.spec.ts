import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { API_BASE, API_URL } from '../api.config';
import { createLocalStorageMock } from '../../../testing/local-storage';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let router: Router;

  const configureSession = () => {
    localStorage.setItem('dumbo_token', 'my-token');
    localStorage.setItem('dumbo_exp', new Date(Date.now() + 60_000).toISOString());
    localStorage.setItem('dumbo_user', JSON.stringify({
      id: 1, nombre: 'Admin', apellido: 'Dumbo', email: 'admin@example.com',
      activo: true, rol: 'Admin', fechaCreacion: new Date().toISOString(),
    }));
  };

  beforeEach(() => {
    vi.stubGlobal('localStorage', createLocalStorageMock());
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    authService.logout();
    httpMock.verify();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('sends Bearer authorization to protected API routes but not public or external URLs', () => {
    configureSession();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);

    http.get(`${API_BASE}/productos`).subscribe();
    const protectedRequest = httpMock.expectOne(`${API_BASE}/productos`);
    expect(protectedRequest.request.headers.get('Authorization')).toBe('Bearer my-token');
    protectedRequest.flush([]);

    http.post(`${API_URL}/login`, { email: 'user@example.com', password: 'secret' }).subscribe();
    const loginRequest = httpMock.expectOne(`${API_URL}/login`);
    expect(loginRequest.request.headers.has('Authorization')).toBe(false);
    loginRequest.flush({});

    http.get('https://api.example.com/data').subscribe();
    const externalRequest = httpMock.expectOne('https://api.example.com/data');
    expect(externalRequest.request.headers.has('Authorization')).toBe(false);
    externalRequest.flush({});
  });

  it('logs out after a protected API request returns 401', () => {
    configureSession();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.get(`${API_BASE}/productos`).subscribe({ error: () => undefined });
    httpMock.expectOne(`${API_BASE}/productos`).flush(null, {
      status: 401, statusText: 'Unauthorized',
    });

    expect(authService.isAuthenticated()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledWith(['/login'], {
      queryParams: { sesion: 'expirada' },
    });
  });

  it('does not log out on 401 from the public login endpoint', () => {
    const logoutSpy = vi.spyOn(authService, 'logout');
    http.post(`${API_URL}/login`, { email: 'user@example.com', password: 'wrong' })
      .subscribe({ error: () => undefined });
    httpMock.expectOne(`${API_URL}/login`).flush(null, {
      status: 401, statusText: 'Unauthorized',
    });
    expect(logoutSpy).not.toHaveBeenCalled();
  });

  it('does not log out on 403 from a protected API route', () => {
    configureSession();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    const logoutSpy = vi.spyOn(authService, 'logout');
    let receivedStatus = 0;

    http.get(`${API_BASE}/productos`).subscribe({
      error: error => receivedStatus = error.status,
    });
    httpMock.expectOne(`${API_BASE}/productos`).flush(null, {
      status: 403, statusText: 'Forbidden',
    });

    expect(logoutSpy).not.toHaveBeenCalled();
    expect(authService.isAuthenticated()).toBe(true);
    expect(receivedStatus).toBe(403);
  });
});
