import { Routes } from '@angular/router';
import { authGuard, roleGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./home/home').then((m) => m.Home),
  },
  {
    path: 'login',
    loadComponent: () => import('./login/login').then((m) => m.Login),
    canActivate: [guestGuard],
  },
  {
    path: 'register',
    loadComponent: () => import('./register/register').then((m) => m.Register),
    canActivate: [guestGuard],
    data: { modo: 'autoregistro' },
  },
  {
    path: 'admin',
    loadComponent: () => import('./admin/admin').then((m) => m.Admin),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] },
  },
  {
    path: 'admin/inventario',
    loadComponent: () => import('./trabajador/inventario/inventario').then((m) => m.Inventario),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] },
  },
  {
    path: 'admin/gestion',
    loadComponent: () => import('./admin/gestion').then((m) => m.Gestion),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] },
  },
  {
    path: 'cliente',
    loadComponent: () => import('./cliente/cliente').then((m) => m.Cliente),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Cliente'] },
  },
  { path: '**', redirectTo: '/' },
];
