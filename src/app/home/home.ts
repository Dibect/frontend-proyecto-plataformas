import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Category, Product } from '../core/api.models';
import { AuthService } from '../core/auth/auth.service';
import { ROLE_HOME } from '../core/auth/roles';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly busqueda = signal('');
  readonly cantidadCarrito = signal(0);
  readonly puedeComprar = computed(() => !this.auth.isAuthenticated() || this.auth.role() === 'Cliente');
  readonly productos = signal<Product[]>([]);
  readonly categorias = signal<Category[]>([]);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  readonly rutaCuenta = computed(() => {
    const role = this.auth.role();
    return role && ROLE_HOME[role] ? ROLE_HOME[role] : '/login';
  });

  readonly etiquetaCuenta = computed(() => {
    if (!this.auth.isAuthenticated()) return 'Mi cuenta';
    const user = this.auth.user();
    return user ? `Hola, ${user.nombre}` : 'Mi cuenta';
  });

  ngOnInit(): void {
    void this.cargarCatalogo();
    if (this.auth.isAuthenticated() && this.auth.role() === 'Cliente') {
      this.api.getCart().subscribe({
        next: cart => this.cantidadCarrito.set(cart.totalUnidades),
        error: error => this.error.set(this.errorMessage(error)),
      });
    }
  }

  onInputBusqueda(event: Event): void {
    this.busqueda.set((event.target as HTMLInputElement).value);
  }

  onBuscar(event: Event): void {
    event.preventDefault();
    void this.cargarCatalogo();
  }

  async cargarCatalogo(categoriaId?: number): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const filters = {
        ...(categoriaId === undefined ? {} : { categoriaId }),
        ...(this.busqueda().trim() ? { busqueda: this.busqueda().trim() } : {}),
      };
      const [products, categories] = await Promise.all([
        firstValueFrom(this.api.getProducts(filters)),
        firstValueFrom(this.api.getCategories()),
      ]);
      this.productos.set(products.filter(product => product.activo));
      this.categorias.set(categories.filter(category => category.activa));
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.cargando.set(false);
    }
  }

  agregarAlCarrito(product: Product): void {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    if (this.auth.role() !== 'Cliente') return;
    this.api.addToCart(product.id, 1).subscribe({
      next: cart => {
        this.cantidadCarrito.set(cart.totalUnidades);
        this.error.set(null);
      },
      error: error => this.error.set(this.errorMessage(error)),
    });
  }

  irAComprar(): void {
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error?.message === 'string') return error.error.message;
      return error.status === 0
        ? 'No hay conexión con el servidor. Inténtalo nuevamente.'
        : `No se pudo completar la solicitud (HTTP ${error.status}).`;
    }
    return 'No se pudo cargar el catálogo.';
  }
}
