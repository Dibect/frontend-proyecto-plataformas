import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Cart, Order } from '../core/api.models';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-cliente',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './cliente.html',
  styleUrl: './cliente.css',
})
export class Cliente implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly cart = signal<Cart>({ items: [], subtotal: 0, totalUnidades: 0 });
  readonly orders = signal<Order[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);
  readonly nombreCompleto = computed(() => {
    const user = this.auth.user();
    return user ? `${user.nombre} ${user.apellido}` : '';
  });

  direccionEntrega = '';
  metodoPago = 'Tarjeta';
  observaciones = '';

  ngOnInit(): void {
    void this.cargarCuenta();
  }

  async cargarCuenta(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [cart, orders, user] = await Promise.all([
        firstValueFrom(this.api.getCart()),
        firstValueFrom(this.api.getMyOrders()),
        firstValueFrom(this.api.getMe()),
      ]);
      this.cart.set(cart);
      this.orders.set(orders);
      this.auth.actualizarUsuario(user);
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  actualizarCantidad(productId: number, cantidad: number): void {
    this.perform(this.api.updateCartItem(productId, cantidad));
  }

  quitar(productId: number): void {
    this.perform(this.api.removeCartItem(productId), true);
  }

  vaciarCarrito(): void {
    this.perform(this.api.clearCart(), true);
  }

  async finalizarCompra(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.success.set(null);
    try {
      const order = await firstValueFrom(this.api.checkout({
        direccionEntrega: this.direccionEntrega.trim(),
        metodoPago: this.metodoPago,
        observaciones: this.observaciones.trim() || null,
      }));
      this.success.set(`Pedido #${order.id} creado correctamente.`);
      this.direccionEntrega = '';
      this.observaciones = '';
      await this.cargarCuenta();
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  cerrarSesion(): void {
    this.auth.logout();
    void this.router.navigate(['/']);
  }

  private perform<T>(request: import('rxjs').Observable<T>, refresh = false): void {
    this.loading.set(true);
    this.error.set(null);
    this.success.set(null);
    request.subscribe({
      next: response => {
        if (this.isCart(response)) this.cart.set(response);
        if (refresh) void this.cargarCuenta();
      },
      error: error => {
        this.error.set(this.errorMessage(error));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }

  private isCart(value: unknown): value is Cart {
    return typeof value === 'object' && value !== null && 'totalUnidades' in value;
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error?.message === 'string') return error.error.message;
      return error.status === 0
        ? 'No hay conexión con el servidor. Inténtalo nuevamente.'
        : `No se pudo completar la solicitud (HTTP ${error.status}).`;
    }
    return 'No se pudo completar la solicitud.';
  }
}
