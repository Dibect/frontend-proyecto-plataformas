import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AuthResponse,
  BestSellingProduct,
  Cart,
  Category,
  CategoryRequest,
  CategorySales,
  CheckoutRequest,
  CriticalStockProduct,
  CsvImportSummary,
  Order,
  OrderStatus,
  Product,
  ProductRequest,
  SalesSummary,
  User
} from './api.models';

const API_URL = '/api';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  register(request: { nombre: string; apellido: string; email: string; password: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_URL}/auth/register`, request);
  }

  login(request: { email: string; password: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_URL}/auth/login`, request);
  }

  getProducts(filters: { categoriaId?: number; busqueda?: string } = {}): Observable<Product[]> {
    let params = new HttpParams();
    if (filters.categoriaId !== undefined) params = params.set('categoriaId', filters.categoriaId);
    if (filters.busqueda) params = params.set('busqueda', filters.busqueda);
    return this.http.get<Product[]>(`${API_URL}/productos`, { params });
  }

  createProduct(request: ProductRequest): Observable<Product> {
    return this.http.post<Product>(`${API_URL}/productos`, request);
  }

  updateProduct(id: number, request: ProductRequest): Observable<void> {
    return this.http.put<void>(`${API_URL}/productos/${id}`, request);
  }

  deleteProduct(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/productos/${id}`);
  }

  importProducts(file: File): Observable<CsvImportSummary> {
    const formData = new FormData();
    formData.append('archivo', file);
    return this.http.post<CsvImportSummary>(`${API_URL}/productos/importar-csv`, formData);
  }

  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${API_URL}/categorias`);
  }

  createCategory(request: CategoryRequest): Observable<Category> {
    return this.http.post<Category>(`${API_URL}/categorias`, request);
  }

  updateCategory(id: number, request: CategoryRequest): Observable<void> {
    return this.http.put<void>(`${API_URL}/categorias/${id}`, request);
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/categorias/${id}`);
  }

  getCart(): Observable<Cart> {
    return this.http.get<Cart>(`${API_URL}/carrito`);
  }

  addToCart(productoId: number, cantidad: number): Observable<Cart> {
    return this.http.post<Cart>(`${API_URL}/carrito/items`, { productoId, cantidad });
  }

  updateCartItem(productoId: number, cantidad: number): Observable<Cart> {
    return this.http.put<Cart>(`${API_URL}/carrito/items/${productoId}`, { cantidad });
  }

  removeCartItem(productoId: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/carrito/items/${productoId}`);
  }

  clearCart(): Observable<void> {
    return this.http.delete<void>(`${API_URL}/carrito`);
  }

  checkout(request: CheckoutRequest): Observable<Order> {
    return this.http.post<Order>(`${API_URL}/pedidos/checkout`, request);
  }

  getMyOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(`${API_URL}/pedidos/mis-pedidos`);
  }

  getOrders(estado?: OrderStatus | ''): Observable<Order[]> {
    const params = estado ? new HttpParams().set('estado', estado) : undefined;
    return this.http.get<Order[]>(`${API_URL}/pedidos`, { params });
  }

  updateOrderStatus(id: number, estado: OrderStatus): Observable<void> {
    return this.http.patch<void>(`${API_URL}/pedidos/${id}/estado`, { estado });
  }

  getMe(): Observable<User> {
    return this.http.get<User>(`${API_URL}/usuarios/me`);
  }

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${API_URL}/usuarios`);
  }

  updateUser(id: number, request: { rol: User['rol']; activo: boolean }): Observable<void> {
    return this.http.put<void>(`${API_URL}/usuarios/${id}`, request);
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/usuarios/${id}`);
  }

  getSales(from?: string, to?: string): Observable<SalesSummary> {
    return this.http.get<SalesSummary>(`${API_URL}/reportes/ventas`, {
      params: this.dateParams(from, to)
    });
  }

  getBestSellers(top = 10, from?: string, to?: string): Observable<BestSellingProduct[]> {
    let params = this.dateParams(from, to).set('top', top);
    return this.http.get<BestSellingProduct[]>(`${API_URL}/reportes/productos-mas-vendidos`, { params });
  }

  getCategorySales(from?: string, to?: string): Observable<CategorySales[]> {
    return this.http.get<CategorySales[]>(`${API_URL}/reportes/ventas-por-categoria`, {
      params: this.dateParams(from, to)
    });
  }

  getCriticalStock(threshold = 5): Observable<CriticalStockProduct[]> {
    return this.http.get<CriticalStockProduct[]>(`${API_URL}/reportes/stock-critico`, {
      params: new HttpParams().set('umbral', threshold)
    });
  }

  private dateParams(from?: string, to?: string): HttpParams {
    let params = new HttpParams();
    if (from) params = params.set('desde', from);
    if (to) params = params.set('hasta', to);
    return params;
  }
}
