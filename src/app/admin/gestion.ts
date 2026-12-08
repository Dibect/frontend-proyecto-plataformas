import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import {
  Category,
  CategoryRequest,
  CategorySales,
  CriticalStockProduct,
  Order,
  OrderStatus,
  SalesSummary,
  User,
  BestSellingProduct,
} from '../core/api.models';

type AdminSection = 'categories' | 'orders' | 'users' | 'reports';
const ORDER_STATUSES: OrderStatus[] = ['Pendiente', 'Pagado', 'Enviado', 'Entregado', 'Cancelado'];

@Component({
  selector: 'app-gestion',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './gestion.html',
  styleUrl: './gestion.css',
})
export class Gestion implements OnInit {
  private readonly api = inject(ApiService);
  readonly statuses = ORDER_STATUSES;
  readonly section = signal<AdminSection>('categories');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);

  readonly categories = signal<Category[]>([]);
  readonly orders = signal<Order[]>([]);
  readonly users = signal<User[]>([]);
  readonly sales = signal<SalesSummary | null>(null);
  readonly bestSellers = signal<BestSellingProduct[]>([]);
  readonly categorySales = signal<CategorySales[]>([]);
  readonly criticalStock = signal<CriticalStockProduct[]>([]);

  readonly orderFilter = signal<OrderStatus | ''>('');
  readonly from = signal('');
  readonly to = signal('');
  readonly categoryId = signal<number | null>(null);
  readonly categoryForm = signal<CategoryRequest>({ nombre: '', descripcion: null, activa: true });

  ngOnInit(): void {
    void this.load();
  }

  async select(section: AdminSection): Promise<void> {
    this.section.set(section);
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      if (this.section() === 'categories') {
        this.categories.set(await firstValueFrom(this.api.getCategories()));
      } else if (this.section() === 'orders') {
        this.orders.set(await firstValueFrom(this.api.getOrders(this.orderFilter())));
      } else if (this.section() === 'users') {
        this.users.set(await firstValueFrom(this.api.getUsers()));
      } else {
        const [sales, best, byCategory, stock] = await Promise.all([
          firstValueFrom(this.api.getSales(this.from() || undefined, this.to() || undefined)),
          firstValueFrom(this.api.getBestSellers(10, this.from() || undefined, this.to() || undefined)),
          firstValueFrom(this.api.getCategorySales(this.from() || undefined, this.to() || undefined)),
          firstValueFrom(this.api.getCriticalStock()),
        ]);
        this.sales.set(sales);
        this.bestSellers.set(best);
        this.categorySales.set(byCategory);
        this.criticalStock.set(stock);
      }
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  editCategory(category: Category): void {
    this.categoryId.set(category.id);
    this.categoryForm.set({
      nombre: category.nombre,
      descripcion: category.descripcion,
      activa: category.activa,
    });
  }

  updateCategoryName(nombre: string): void {
    this.categoryForm.update(value => ({ ...value, nombre }));
  }

  updateCategoryDescription(descripcion: string | null): void {
    this.categoryForm.update(value => ({ ...value, descripcion }));
  }

  updateCategoryActive(activa: boolean): void {
    this.categoryForm.update(value => ({ ...value, activa }));
  }

  async saveCategory(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const request = this.categoryForm();
      const data = {
        ...request,
        nombre: request.nombre.trim(),
        descripcion: request.descripcion?.trim() || null,
      };
      if (this.categoryId() === null) {
        await firstValueFrom(this.api.createCategory(data));
        this.message.set('Categoría creada.');
      } else {
        await firstValueFrom(this.api.updateCategory(this.categoryId()!, data));
        this.message.set('Categoría actualizada.');
      }
      this.resetCategory();
      this.categories.set(await firstValueFrom(this.api.getCategories()));
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async deleteCategory(category: Category): Promise<void> {
    if (!window.confirm(`¿Eliminar la categoría "${category.nombre}"?`)) return;
    await this.run(async () => {
      await firstValueFrom(this.api.deleteCategory(category.id));
      this.categories.set(await firstValueFrom(this.api.getCategories()));
      this.message.set('Categoría eliminada.');
    });
  }

  async updateOrder(order: Order, status: OrderStatus): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.updateOrderStatus(order.id, status));
      this.orders.set(await firstValueFrom(this.api.getOrders(this.orderFilter())));
      this.message.set(`Estado del pedido #${order.id} actualizado.`);
    });
  }

  async updateUser(user: User, event: Event): Promise<void> {
    const [role, active] = (event.target as HTMLSelectElement).value.split(':');
    await this.run(async () => {
      await firstValueFrom(this.api.updateUser(user.id, {
        rol: role as User['rol'],
        activo: active === 'true',
      }));
      this.users.set(await firstValueFrom(this.api.getUsers()));
      this.message.set(`Usuario ${user.email} actualizado.`);
    });
  }

  async deleteUser(user: User): Promise<void> {
    if (!window.confirm(`¿Eliminar la cuenta de ${user.email}?`)) return;
    await this.run(async () => {
      await firstValueFrom(this.api.deleteUser(user.id));
      this.users.set(await firstValueFrom(this.api.getUsers()));
      this.message.set('Usuario eliminado.');
    });
  }

  resetCategory(): void {
    this.categoryId.set(null);
    this.categoryForm.set({ nombre: '', descripcion: null, activa: true });
  }

  private async run(operation: () => Promise<void>): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await operation();
    } catch (error) {
      this.error.set(this.errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error?.message === 'string') return error.error.message;
      if (error.status === 0) return 'No hay conexión con el servidor.';
      return `La solicitud falló (HTTP ${error.status}).`;
    }
    return 'No se pudo completar la solicitud.';
  }
}
