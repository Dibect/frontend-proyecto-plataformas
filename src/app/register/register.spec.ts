import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Register } from './register';
import { API_URL } from '../core/api.config';
import { AuthService } from '../core/auth/auth.service';
import { createLocalStorageMock } from '../../testing/local-storage';

describe('Register', () => {
  let component: Register;
  let http: HttpTestingController;
  let router: Router;
  let auth: AuthService;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', createLocalStorageMock());
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    component = TestBed.createComponent(Register).componentInstance;
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    auth.logout();
    http.verify();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('creates an account using the backend DTO and saves its session', async () => {
    component.form.setValue({
      nombre: ' Ana ',
      apellido: ' Pérez ',
      email: 'ana@example.com',
      password: 'password123',
    });
    component.onSubmit();

    const request = http.expectOne(`${API_URL}/register`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      nombre: 'Ana',
      apellido: 'Pérez',
      email: 'ana@example.com',
      password: 'password123',
    });
    request.flush({
      token: 'jwt',
      expiraEn: new Date(Date.now() + 60_000).toISOString(),
      usuario: {
        id: 2, nombre: 'Ana', apellido: 'Pérez', email: 'ana@example.com',
        rol: 'Cliente', activo: true, fechaCreacion: new Date().toISOString(),
      },
    });

    expect(auth.role()).toBe('Cliente');
    expect(router.navigate).toHaveBeenCalledWith(['/cliente']);
  });

  it('blocks invalid registrations before making a request', () => {
    component.onSubmit();
    http.expectNone(`${API_URL}/register`);
    expect(component.form.controls.nombre.touched).toBe(true);
  });

  it('shows the backend conflict message', async () => {
    component.form.setValue({
      nombre: 'Ana',
      apellido: 'Pérez',
      email: 'ana@example.com',
      password: 'password123',
    });
    component.onSubmit();
    http.expectOne(`${API_URL}/register`).flush(
      { message: 'Ya existe una cuenta con ese correo electrónico.' },
      { status: 409, statusText: 'Conflict' },
    );
    expect(component.errorMessage()).toBe('Ya existe una cuenta con ese correo electrónico.');
  });
});
