import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class Admin {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly iniciales = computed(() => {
    const user = this.auth.user();
    const partes = [user?.nombre, user?.apellido].filter(
      (parte): parte is string => Boolean(parte?.trim())
    );
    if (partes.length === 0) return 'A';
    if (partes.length === 1) return partes[0][0].toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  });

  cerrarSesion() {
    this.auth.logout();
    this.router.navigate(['/']);
  }
}