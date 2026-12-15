import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiResponse } from '../models';
import { CheckoutPayload, CreateOrderResponse, OrderSummary } from '../models/order.model';
import { CartService } from './cart.service';

@Injectable({ providedIn: 'root' })
export class OrderService {
  constructor(
    private readonly http: HttpClient,
    private readonly cart: CartService
  ) {}

  create(payload: CheckoutPayload): Observable<CreateOrderResponse> {
    let headers = new HttpHeaders({
      Accept: 'application/json',
      'Idempotency-Key': payload.idempotency_key,
    });
    const cartToken = this.cart.getGuestToken();
    if (cartToken) {
      headers = headers.set('X-Cart-Token', cartToken);
    }

    const body = { ...payload };
    delete (body as { accept_terms?: boolean }).accept_terms;

    return this.http
      .post<ApiResponse<OrderSummary & { checkout_url?: string | null; access_token?: string }>>(
        `${environment.apiUrl}/orders`,
        body,
        { headers }
      )
      .pipe(
        map((r) => {
          const data = r.data;
          return {
            order: data,
            checkout_url: data.checkout_url ?? null,
            confirmation_token: data.access_token || data.confirmation_token,
          };
        })
      );
  }

  confirmation(number: string, token?: string | null): Observable<OrderSummary> {
    const params: Record<string, string> = {};
    if (token) {
      params['token'] = token;
    }
    let headers = new HttpHeaders({ Accept: 'application/json' });
    const auth = sessionStorage.getItem('che_pizza_token');
    if (auth) {
      headers = headers.set('Authorization', `Bearer ${auth}`);
    }

    return this.http
      .get<ApiResponse<OrderSummary>>(`${environment.apiUrl}/orders/${number}/confirmation`, {
        headers,
        params,
      })
      .pipe(map((r) => r.data));
  }
}
