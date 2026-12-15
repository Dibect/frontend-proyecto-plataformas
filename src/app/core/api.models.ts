export interface User {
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
  usuario: User;
}

export interface Product {
  id: number;
  sku: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  stock: number;
  categoriaId: number;
  categoria: string;
  activo: boolean;
}

export interface ProductRequest {
  sku: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  stock: number;
  categoriaId: number;
  activo: boolean;
}

export interface Category {
  id: number;
  nombre: string;
  descripcion: string | null;
  activa: boolean;
}

export interface CategoryRequest {
  nombre: string;
  descripcion: string | null;
  activa: boolean;
}

export interface CartItem {
  productoId: number;
  sku: string;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  subtotalItem: number;
  stockDisponible: number;
}

export interface Cart {
  items: CartItem[];
  subtotal: number;
  totalUnidades: number;
}

export interface CheckoutRequest {
  direccionEntrega: string;
  metodoPago: string;
  observaciones: string | null;
}

export interface OrderDetail {
  productoId: number;
  sku: string;
  nombreProducto: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export type OrderStatus = 'Pendiente' | 'Pagado' | 'Enviado' | 'Entregado' | 'Cancelado';

export interface Order {
  id: number;
  usuarioId: number;
  nombreUsuario: string | null;
  fechaPedido: string;
  estado: OrderStatus;
  direccionEntrega: string;
  metodoPago: string;
  observaciones: string | null;
  total: number;
  detalles: OrderDetail[];
}

export interface CsvImportSummary {
  procesados: number;
  creados: number;
  actualizados: number;
  errores: string[];
}

export interface SalesSummary {
  totalIngresos: number;
  totalPedidos: number;
  ticketPromedio: number;
  ventasPorDia: { fecha: string; ingresos: number; pedidos: number }[];
}

export interface BestSellingProduct {
  productoId: number;
  sku: string;
  nombre: string;
  unidadesVendidas: number;
  ingresos: number;
}

export interface CategorySales {
  categoriaId: number;
  categoria: string;
  unidadesVendidas: number;
  ingresos: number;
}

export interface CriticalStockProduct {
  productoId: number;
  sku: string;
  nombre: string;
  stock: number;
  categoria: string;
}
