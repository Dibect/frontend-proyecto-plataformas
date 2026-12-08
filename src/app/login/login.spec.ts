import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { Login } from './login';
import { API_URL } from '../core/api.config';
import { AuthService } from '../core/auth/auth.service';
import { createLocalStorageMock } from '../../testing/local-storage';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let http: HttpTestingController;
  let router: Router;
  let auth: AuthService;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', createLocalStorageMock());
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Login);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  });

  afterEach(() => {
    auth.logout();
    http.verify();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it.each([
    ['Admin', '/admin'],
    ['Cliente', '/cliente'],
  ] as const)('sends backend credentials and routes %s to %s', async (rol, destination) => {
    const component = fixture.componentInstance;
    component.form.setValue({ correo: 'user@example.com', contrasena: 'password123' });
    component.onSubmit();

    const request = http.expectOne(`${API_URL}/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'user@example.com', password: 'password123' });
    request.flush({
      token: 'jwt',
      expiraEn: new Date(Date.now() + 60_000).toISOString(),
      usuario: {
        id: 1, nombre: 'Prueba', apellido: 'Usuario', email: 'user@example.com',
        rol, activo: true, fechaCreacion: new Date().toISOString(),
      },
    });

    await fixture.whenStable();
    expect(router.navigateByUrl).toHaveBeenCalledWith(destination);
    expect(auth.role()).toBe(rol);
  });

  it('shows the backend login error', async () => {
    const component = fixture.componentInstance;
    component.form.setValue({ correo: 'user@example.com', contrasena: 'wrong' });
    component.onSubmit();
    http.expectOne(`${API_URL}/login`).flush(
      { message: 'Credenciales inválidas o cuenta inactiva.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await fixture.whenStable();
    expect(component.errorMessage()).toBe('Credenciales inválidas o cuenta inactiva.');
  });

  it('does not send invalid form values', () => {
    fixture.componentInstance.onSubmit();
    http.expectNone(`${API_URL}/login`);
  });
});
