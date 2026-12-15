import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse, PaginationMeta, Product, ProductListParams } from '../models';

export interface ProductListResult {
  items: Product[];
  meta: PaginationMeta | null;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  constructor(private readonly api: ApiService) {}

  list(params: ProductListParams = {}): Observable<ProductListResult> {
    const query: Record<string, string | number | boolean | undefined> = {
      category: params.category,
      search: params.search,
      sort: params.sort,
      page: params.page,
      per_page: params.per_page,
    };
    if (params.featured !== undefined) {
      query['featured'] = params.featured ? 1 : 0;
    }
    if (params.available !== undefined) {
      query['available'] = params.available ? 1 : 0;
    }

    return this.api.get<Product[]>('/products', query).pipe(
      map((res: ApiResponse<Product[]>) => ({
        items: res.data ?? [],
        meta: (res.meta as PaginationMeta) ?? null,
      }))
    );
  }

  getBySlug(slug: string): Observable<Product> {
    return this.api.get<Product>(`/products/${slug}`).pipe(map((res) => res.data));
  }
}
