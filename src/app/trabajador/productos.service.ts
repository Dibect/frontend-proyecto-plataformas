import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, forkJoin, map } from 'rxjs';
import { API_BASE } from '../core/api.config';
import { Category, CsvImportSummary, Product, ProductRequest } from '../core/api.models';

export type EstadoInventario = 'todos' | 'disponible' | 'stock-bajo' | 'sin-stock';

export interface ProductoInventario extends Product {
  categoriaNombre: string;
  urlImagen: null;
}

export interface CategoriaInventario {
  id: number;
  nombre: string;
}

export interface ResumenInventario {
  totalProductos: number;
  unidadesEnStock: number;
  productosStockBajo: number;
}

export interface ListadoInventario {
  productos: ProductoInventario[];
  categorias: CategoriaInventario[];
  resumen: ResumenInventario;
  pagina: number;
  tamanoPagina: number;
  total: number;
}

export type CrearProductoRequest = ProductRequest;
export type ResultadoImportacionProductos = CsvImportSummary;

export interface FiltrosInventario {
  pagina: number;
  tamanoPagina: number;
  busqueda: string;
  categoriaId: number | null;
  estado: EstadoInventario;
}

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/productos`;

  listar(filtros: FiltrosInventario): Observable<ListadoInventario> {
    let params = new HttpParams();
    if (filtros.busqueda.trim()) params = params.set('busqueda', filtros.busqueda.trim());
    if (filtros.categoriaId !== null) params = params.set('categoriaId', filtros.categoriaId);

    return forkJoin({
      products: this.http.get<Product[]>(this.url, { params }),
      categories: this.http.get<Category[]>(`${API_BASE}/categorias`)
    }).pipe(map(({ products, categories }) => {
      const visibleProducts = products
        .filter(product => this.matchesState(product.stock, filtros.estado))
        .map(product => ({
          ...product,
          categoriaNombre: product.categoria,
          urlImagen: null
        }));
      const start = (filtros.pagina - 1) * filtros.tamanoPagina;
      return {
        productos: visibleProducts.slice(start, start + filtros.tamanoPagina),
        categorias: categories.map(({ id, nombre }) => ({ id, nombre })),
        resumen: {
          totalProductos: visibleProducts.length,
          unidadesEnStock: visibleProducts.reduce((total, product) => total + product.stock, 0),
          productosStockBajo: visibleProducts.filter(product => product.stock > 0 && product.stock <= 10).length
        },
        pagina: filtros.pagina,
        tamanoPagina: filtros.tamanoPagina,
        total: visibleProducts.length
      };
    }));
  }

  crear(request: CrearProductoRequest): Observable<Product> {
    return this.http.post<Product>(this.url, request);
  }

  actualizar(id: number, request: CrearProductoRequest): Observable<void> {
    return this.http.put<void>(`${this.url}/${id}`, request);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  importarCsv(archivo: File): Observable<ResultadoImportacionProductos> {
    const formData = new FormData();
    formData.append('archivo', archivo, archivo.name);
    return this.http.post<ResultadoImportacionProductos>(`${this.url}/importar-csv`, formData);
  }

  private matchesState(stock: number, state: EstadoInventario): boolean {
    if (state === 'disponible') return stock > 10;
    if (state === 'stock-bajo') return stock > 0 && stock <= 10;
    if (state === 'sin-stock') return stock === 0;
    return true;
  }
}
