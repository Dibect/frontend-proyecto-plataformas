import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, throwError, tap } from 'rxjs';
import { API_URL } from '../api.config';
import { ROLE_HOME } from './roles';

export interface Usuario {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  rol: 'Admin' | 'Cliente';
  activo: boolean;
  fechaCreacion: string;
}

export interface AuthResponse {
  token: string;
  expiraEn: string;
  usuario: Usuario;
}

export interface RegistroRequest {
  nombre: string;
  apellido: string;
  email: string;
  password: string;
}

export type MotivoLogout = 'manual' | 'expirada';

const MARGEN_EXPIRACION_MS = 10_000;

export function extraerExpiracionDeJwt(token: string): string | null {
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return null;
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload: unknown = JSON.parse(atob(padded));
    if (typeof payload !== 'object' || payload === null) return null;
    const exp = (payload as Record<string, unknown>)['exp'];
    return typeof exp === 'number' ? new Date(exp * 1000).toISOString() : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private logoutTimer: ReturnType<typeof setTimeout> | null = null;

  readonly token = signal<string | null>(localStorage.getItem('dumbo_token'));
  readonly user = signal<Usuario | null>(this.loadUserFromStorage());
  readonly fechaExpiracion = signal<string | null>(this.loadExpirationFromStorage());
  readonly isAuthenticated = computed(() => {
    const token = this.token();
    return token !== null && !this.estaVencida(this.fechaExpiracion());
  });
  readonly role = computed(() => (this.isAuthenticated() ? this.user()?.rol ?? null : null));

  constructor() {
    if (this.token()) {
      if (this.estaVencida(this.fechaExpiracion())) this.limpiarEstadoSesion();
      else this.programarAutoLogout();
    }
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_URL}/login`, {
      email: email.trim(),
      password
    }).pipe(
      tap(response => this.setSession(response)),
      catchError((error: HttpErrorResponse) => throwError(() => this.mensajeError(error)))
    );
  }

  register(data: RegistroRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_URL}/register`, {
      nombre: data.nombre.trim(),
      apellido: data.apellido.trim(),
      email: data.email.trim(),
      password: data.password
    }).pipe(
      tap(response => this.setSession(response)),
      catchError((error: HttpErrorResponse) => throwError(() => this.mensajeError(error)))
    );
  }

  verificarVigencia(): boolean {
    if (!this.token()) return false;
    if (this.estaVencida(this.fechaExpiracion())) {
      this.limpiarEstadoSesion();
      return false;
    }
    return true;
  }

  actualizarUsuario(user: Usuario): void {
    this.user.set(user);
    localStorage.setItem('dumbo_user', JSON.stringify(user));
  }

  logout(motivo: MotivoLogout = 'manual'): void {
    this.limpiarEstadoSesion();
    if (motivo === 'expirada') {
      void this.router.navigate(['/login'], { queryParams: { sesion: 'expirada' } });
      return;
    }
    void this.router.navigate(['/login']);
  }

  private setSession(response: AuthResponse): void {
    const expiration = response.expiraEn || extraerExpiracionDeJwt(response.token);
    this.token.set(response.token);
    this.user.set(response.usuario);
    this.fechaExpiracion.set(expiration);
    localStorage.setItem('dumbo_token', response.token);
    localStorage.setItem('dumbo_user', JSON.stringify(response.usuario));
    if (expiration) localStorage.setItem('dumbo_exp', expiration);
    else localStorage.removeItem('dumbo_exp');
    this.programarAutoLogout();
  }

  private limpiarEstadoSesion(): void {
    if (this.logoutTimer !== null) clearTimeout(this.logoutTimer);
    this.logoutTimer = null;
    this.token.set(null);
    this.user.set(null);
    this.fechaExpiracion.set(null);
    localStorage.removeItem('dumbo_token');
    localStorage.removeItem('dumbo_user');
    localStorage.removeItem('dumbo_exp');
  }

  private programarAutoLogout(): void {
    if (this.logoutTimer !== null) clearTimeout(this.logoutTimer);
    const expirationMs = Date.parse(this.fechaExpiracion() ?? '');
    if (Number.isNaN(expirationMs)) return;
    const delay = expirationMs - Date.now() - MARGEN_EXPIRACION_MS;
    if (delay <= 0) {
      this.logout('expirada');
      return;
    }
    this.logoutTimer = setTimeout(
      () => this.logout('expirada'),
      Math.min(delay, 2_147_483_647)
    );
  }

  private estaVencida(expiration: string | null): boolean {
    const expirationMs = Date.parse(expiration ?? '');
    return Number.isNaN(expirationMs) || expirationMs - MARGEN_EXPIRACION_MS <= Date.now();
  }

  private loadExpirationFromStorage(): string | null {
    const savedExpiration = localStorage.getItem('dumbo_exp');
    if (savedExpiration) return savedExpiration;
    const token = localStorage.getItem('dumbo_token');
    return token ? extraerExpiracionDeJwt(token) : null;
  }

  private loadUserFromStorage(): Usuario | null {
    try {
      const savedUser = localStorage.getItem('dumbo_user');
      if (!savedUser) return null;
      const user: unknown = JSON.parse(savedUser);
      if (typeof user !== 'object' || user === null) return null;
      return user as Usuario;
    } catch {
      localStorage.removeItem('dumbo_user');
      localStorage.removeItem('dumbo_token');
      localStorage.removeItem('dumbo_exp');
      return null;
    }
  }

  private mensajeError(error: HttpErrorResponse): string {
    if (typeof error.error?.message === 'string') return error.error.message;
    if (error.status === 0) return 'No hay conexión con el servidor. Inténtalo nuevamente.';
    if (error.status === 401) return 'Credenciales inválidas o cuenta inactiva.';
    if (error.status === 409) return 'Ya existe una cuenta con ese correo electrónico.';
    if (error.status >= 500) return 'El servidor tuvo un problema. Inténtalo más tarde.';
    return `No se pudo completar la solicitud (HTTP ${error.status}).`;
  }
}
