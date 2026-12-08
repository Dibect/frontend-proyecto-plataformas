import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiService } from './api.service';

describe('ApiService', () => {
  let api: ApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses backend product query names and product CRUD routes', () => {
    api.getProducts({ categoriaId: 3, busqueda: 'leche' }).subscribe();
    const list = http.expectOne(request => request.url === '/api/productos');
    expect(list.request.method).toBe('GET');
    expect(list.request.params.get('categoriaId')).toBe('3');
    expect(list.request.params.get('busqueda')).toBe('leche');
    list.flush([]);

    const product = {
      sku: 'SKU-1', nombre: 'Leche', descripcion: null,
      precio: 1200, stock: 5, categoriaId: 3, activo: true,
    };
    api.createProduct(product).subscribe();
    const create = http.expectOne('/api/productos');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(product);
    create.flush({ id: 1, ...product, categoria: 'Lácteos' });

    api.updateProduct(1, product).subscribe();
    const update = http.expectOne('/api/productos/1');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual(product);
    update.flush(null);

    api.deleteProduct(1).subscribe();
    const remove = http.expectOne('/api/productos/1');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
  });

  it('sends product CSV imports as multipart field archivo', () => {
    const file = new File(['sku,nombre'], 'productos.csv', { type: 'text/csv' });
    api.importProducts(file).subscribe();
    const request = http.expectOne('/api/productos/importar-csv');
    expect(request.request.method).toBe('POST');
    expect((request.request.body as FormData).get('archivo')).toEqual(file);
    request.flush({ procesados: 1, creados: 1, actualizados: 0, errores: [] });
  });

  it('uses backend paths, verbs, and field names for categories, cart, and orders', () => {
    api.getCategories().subscribe();
    http.expectOne('/api/categorias').flush([]);

    api.addToCart(12, 2).subscribe();
    const add = http.expectOne('/api/carrito/items');
    expect(add.request.method).toBe('POST');
    expect(add.request.body).toEqual({ productoId: 12, cantidad: 2 });
    add.flush({ items: [], subtotal: 0, totalUnidades: 0 });

    api.updateCartItem(12, 1).subscribe();
    const update = http.expectOne('/api/carrito/items/12');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({ cantidad: 1 });
    update.flush({ items: [], subtotal: 0, totalUnidades: 0 });

    api.removeCartItem(12).subscribe();
    expect(http.expectOne('/api/carrito/items/12').request.method).toBe('DELETE');
    api.clearCart().subscribe();
    expect(http.expectOne('/api/carrito').request.method).toBe('DELETE');

    api.getMyOrders().subscribe();
    expect(http.expectOne('/api/pedidos/mis-pedidos').request.method).toBe('GET');
    api.getOrders('Pendiente').subscribe();
    const orders = http.expectOne('/api/pedidos?estado=Pendiente');
    expect(orders.request.method).toBe('GET');
    orders.flush([]);

    api.updateOrderStatus(5, 'Pagado').subscribe();
    const status = http.expectOne('/api/pedidos/5/estado');
    expect(status.request.method).toBe('PATCH');
    expect(status.request.body).toEqual({ estado: 'Pagado' });
    status.flush(null);
  });

  it('uses backend report query parameter names', () => {
    api.getSales('2026-01-01', '2026-01-31').subscribe();
    const sales = http.expectOne('/api/reportes/ventas?desde=2026-01-01&hasta=2026-01-31');
    expect(sales.request.method).toBe('GET');
    sales.flush({ totalIngresos: 0, totalPedidos: 0, ticketPromedio: 0, ventasPorDia: [] });

    api.getBestSellers(3, '2026-01-01', '2026-01-31').subscribe();
    const bestSellers = http.expectOne(
      '/api/reportes/productos-mas-vendidos?desde=2026-01-01&hasta=2026-01-31&top=3',
    );
    bestSellers.flush([]);

    api.getCategorySales().subscribe();
    http.expectOne('/api/reportes/ventas-por-categoria').flush([]);
    api.getCriticalStock(4).subscribe();
    const stock = http.expectOne('/api/reportes/stock-critico?umbral=4');
    stock.flush([]);
  });
});
