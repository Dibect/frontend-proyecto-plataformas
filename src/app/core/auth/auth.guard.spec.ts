import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { authGuard, roleGuard, guestGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { createLocalStorageMock } from '../../../testing/local-storage';

describe('Auth Guards', () => {
  let router: Router;
  const mockState = {} as RouterStateSnapshot;

  const crearRouteConRoles = (roles: string[]): ActivatedRouteSnapshot =>
    ({
      data: { roles },
    }) as unknown as ActivatedRouteSnapshot;

  beforeEach(() => {
    vi.stubGlobal('localStorage', createLocalStorageMock());
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  const inicializarContexto = () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    router = TestBed.inject(Router);
    TestBed.inject(AuthService);
  };

  describe('authGuard', () => {
    it('debe permitir el acceso con sesión vigente', () => {
      localStorage.setItem('dumbo_token', 'token-valido');
      localStorage.setItem('dumbo_exp', new Date(Date.now() + 60_000).toISOString());
      localStorage.setItem(
        'dumbo_user',
        JSON.stringify({
          id: 1, nombre: 'Ana', apellido: 'Prueba', email: 'a@b.cl',
          activo: true, fechaCreacion: new Date().toISOString(), rol: 'Cliente',
        })
      );

      inicializarContexto();

      const resultado = TestBed.runInInjectionContext(() =>
        authGuard({} as ActivatedRouteSnapshot, mockState)
      );
      expect(resultado).toBe(true);
    });

    it('debe redirigir a /login si la sesión venció o no existe', () => {
      localStorage.setItem('dumbo_token', 'token-vencido');
      localStorage.setItem('dumbo_exp', new Date(Date.now() - 10_000).toISOString());

      inicializarContexto();

      const resultado = TestBed.runInInjectionContext(() =>
        authGuard({} as ActivatedRouteSnapshot, mockState)
      ) as UrlTree;
      expect(router.serializeUrl(resultado)).toBe('/login');
    });
  });

  describe('roleGuard', () => {
    it('debe permitir el acceso cuando el rol coincide', () => {
      localStorage.setItem('dumbo_token', 'token-valido');
      localStorage.setItem('dumbo_exp', new Date(Date.now() + 60_000).toISOString());
      localStorage.setItem(
        'dumbo_user',
        JSON.stringify({
          id: 1,
          nombre: 'Admin',
          apellido: 'Dumbo',
          email: 'admin@dumbo.cl',
          activo: true,
          fechaCreacion: new Date().toISOString(),
          rol: 'Admin',
        })
      );

      inicializarContexto();

      const route = crearRouteConRoles(['Admin']);
      const resultado = TestBed.runInInjectionContext(() => roleGuard(route, mockState));
      expect(resultado).toBe(true);
    });

    it('debe redirigir al inicio de su rol si no tiene permiso para la ruta', () => {
      localStorage.setItem('dumbo_token', 'token-valido');
      localStorage.setItem('dumbo_exp', new Date(Date.now() + 60_000).toISOString());
      localStorage.setItem(
        'dumbo_user',
        JSON.stringify({
          id: 2, nombre: 'Cli', apellido: 'Prueba', email: 'cli@dumbo.cl',
          activo: true, fechaCreacion: new Date().toISOString(), rol: 'Cliente',
        })
      );

      inicializarContexto();

      const route = crearRouteConRoles(['Admin']);
      const resultado = TestBed.runInInjectionContext(() =>
        roleGuard(route, mockState)
      ) as UrlTree;
      expect(router.serializeUrl(resultado)).toBe('/cliente');
    });

    it('debe redirigir a /login si no hay sesión', () => {
      inicializarContexto();

      const route = crearRouteConRoles(['Cliente']);
      const resultado = TestBed.runInInjectionContext(() =>
        roleGuard(route, mockState)
      ) as UrlTree;
      expect(router.serializeUrl(resultado)).toBe('/login');
    });
  });

  describe('guestGuard', () => {
    it('debe permitir el acceso sin sesión activa', () => {
      inicializarContexto();

      const resultado = TestBed.runInInjectionContext(() =>
        guestGuard({} as ActivatedRouteSnapshot, mockState)
      );
      expect(resultado).toBe(true);
    });

    it('debe permitir el acceso si el token guardado ya venció', () => {
      localStorage.setItem('dumbo_token', 'token-vencido');
      localStorage.setItem('dumbo_exp', new Date(Date.now() - 10_000).toISOString());
      localStorage.setItem(
        'dumbo_user',
        JSON.stringify({
          id: 1, nombre: 'Cli', apellido: 'Prueba', email: 'cli@dumbo.cl',
          activo: true, fechaCreacion: new Date().toISOString(), rol: 'Cliente',
        })
      );

      inicializarContexto();

      const resultado = TestBed.runInInjectionContext(() =>
        guestGuard({} as ActivatedRouteSnapshot, mockState)
      );
      expect(resultado).toBe(true);
    });

    it('debe redirigir a /admin si hay sesión de Admin', () => {
      localStorage.setItem('dumbo_token', 'token-valido');
      localStorage.setItem('dumbo_exp', new Date(Date.now() + 60_000).toISOString());
      localStorage.setItem(
        'dumbo_user',
        JSON.stringify({
          id: 1,
          nombre: 'Admin',
          apellido: 'Dumbo',
          email: 'admin@dumbo.cl',
          activo: true,
          fechaCreacion: new Date().toISOString(),
          rol: 'Admin',
        })
      );

      inicializarContexto();

      const resultado = TestBed.runInInjectionContext(() =>
        guestGuard({} as ActivatedRouteSnapshot, mockState)
      ) as UrlTree;
      expect(router.serializeUrl(resultado)).toBe('/admin');
    });

    it('debe redirigir a /login cuando el rol guardado no es válido', () => {
      localStorage.setItem('dumbo_token', 'token-valido');
      localStorage.setItem('dumbo_exp', new Date(Date.now() + 60_000).toISOString());
      localStorage.setItem(
        'dumbo_user',
        JSON.stringify({
          id: 2,
          nombre: 'Desconocido',
          apellido: 'Usuario',
          email: 'unknown@dumbo.cl',
          activo: true,
          fechaCreacion: new Date().toISOString(),
          rol: 'Unknown',
        })
      );

      inicializarContexto();

      const resultado = TestBed.runInInjectionContext(() =>
        roleGuard(crearRouteConRoles(['Admin']), mockState)
      ) as UrlTree;
      expect(router.serializeUrl(resultado)).toBe('/login');
    });

    it('debe redirigir a /cliente si hay sesión de Cliente', () => {
      localStorage.setItem('dumbo_token', 'token-valido');
      localStorage.setItem('dumbo_exp', new Date(Date.now() + 60_000).toISOString());
      localStorage.setItem(
        'dumbo_user',
        JSON.stringify({
          id: 3, nombre: 'Cli', apellido: 'Prueba', email: 'cli@dumbo.cl',
          activo: true, fechaCreacion: new Date().toISOString(), rol: 'Cliente',
        })
      );

      inicializarContexto();

      const resultado = TestBed.runInInjectionContext(() =>
        guestGuard({} as ActivatedRouteSnapshot, mockState)
      ) as UrlTree;
      expect(router.serializeUrl(resultado)).toBe('/cliente');
    });
  });
});