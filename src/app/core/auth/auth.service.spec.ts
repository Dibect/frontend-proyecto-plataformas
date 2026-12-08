import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { API_URL } from '../api.config';
import { createLocalStorageMock } from '../../../testing/local-storage';

const user = {
  id: 1,
  nombre: 'Dumbo',
  apellido: 'Admin',
  email: 'admin@example.com',
  rol: 'Admin',
  activo: true,
  fechaCreacion: new Date().toISOString(),
};

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    vi.stubGlobal('localStorage', createLocalStorageMock());
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    service.logout();
    http.verify();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('sends backend login names and persists the returned token and user', () => {
    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    service.login(' admin@example.com ', 'secret123').subscribe();
    const request = http.expectOne(`${API_URL}/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'admin@example.com', password: 'secret123' });
    request.flush({ token: 'jwt', expiraEn: expiresAt, usuario: user });

    expect(service.isAuthenticated()).toBe(true);
    expect(service.role()).toBe('Admin');
    expect(localStorage.getItem('dumbo_token')).toBe('jwt');
    expect(JSON.parse(localStorage.getItem('dumbo_user')!)).toEqual(user);
  });

  it('sends the backend registration DTO and starts the returned session', () => {
    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    service.register({
      nombre: ' Ana ', apellido: ' Pérez ', email: ' ana@example.com ', password: 'password123',
    }).subscribe();
    const request = http.expectOne(`${API_URL}/register`);
    expect(request.request.body).toEqual({
      nombre: 'Ana', apellido: 'Pérez', email: 'ana@example.com', password: 'password123',
    });
    request.flush({
      token: 'jwt-register',
      expiraEn: expiresAt,
      usuario: { ...user, rol: 'Cliente', email: 'ana@example.com' },
    });
    expect(service.isAuthenticated()).toBe(true);
    expect(service.role()).toBe('Cliente');
  });

  it('clears an expired stored token on initialization', () => {
    localStorage.setItem('dumbo_token', 'expired');
    localStorage.setItem('dumbo_exp', new Date(Date.now() - 60_000).toISOString());
    localStorage.setItem('dumbo_user', JSON.stringify(user));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const restored = TestBed.inject(AuthService);
    expect(restored.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('dumbo_token')).toBeNull();
    expect(localStorage.getItem('dumbo_user')).toBeNull();
  });

  it('logs out at the token expiry safety margin reported by the backend', () => {
    vi.useFakeTimers();
    const expiresAt = new Date(Date.now() + 20_000).toISOString();
    service.login('admin@example.com', 'secret123').subscribe();
    http.expectOne(`${API_URL}/login`).flush({ token: 'short-lived', expiraEn: expiresAt, usuario: user });
    vi.advanceTimersByTime(10_000);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.token()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { sesion: 'expirada' },
    });
  });
});
