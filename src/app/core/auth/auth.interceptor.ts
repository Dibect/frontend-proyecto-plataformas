import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE, API_URL } from '../api.config';
import { AuthService } from './auth.service';

const PUBLIC_AUTH_ENDPOINTS = [`${API_URL}/login`, `${API_URL}/register`];

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const isApiRequest = request.url.startsWith(`${API_BASE}/`);
  const isPublicAuth = PUBLIC_AUTH_ENDPOINTS.some(endpoint => request.url === endpoint);
  const token = auth.token();
  const hasSession = isApiRequest && !isPublicAuth && token && auth.isAuthenticated();
  const authorizedRequest = hasSession
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authorizedRequest).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && hasSession) auth.logout('expirada');
      return throwError(() => error);
    })
  );
};
