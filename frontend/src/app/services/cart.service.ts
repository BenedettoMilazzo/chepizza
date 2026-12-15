import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiResponse } from '../models';
import { AddCartItemPayload, CartDto, CartItemDto } from '../models/cart.model';

const TOKEN_KEY = 'che_pizza_cart_token';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly cartSubject = new BehaviorSubject<CartDto | null>(null);
  readonly cart$ = this.cartSubject.asObservable();

  private readonly itemCountSubject = new BehaviorSubject<number>(0);
  readonly itemCount$ = this.itemCountSubject.asObservable();

  /** @deprecated prefer cart$ — kept for header/badge compatibility during transition */
  readonly items$ = this.cart$.pipe(map((c) => c?.items ?? []));

  constructor(private readonly http: HttpClient) {
    this.refresh().subscribe({ error: () => undefined });
  }

  get cart(): CartDto | null {
    return this.cartSubject.value;
  }

  get itemCount(): number {
    return this.itemCountSubject.value;
  }

  getGuestToken(): string | null {
    return sessionStorage.getItem(TOKEN_KEY);
  }

  refresh(): Observable<CartDto> {
    return this.http
      .get<ApiResponse<CartDto>>(`${environment.apiUrl}/cart`, {
        headers: this.cartHeaders(),
        observe: 'response',
      })
      .pipe(
        tap((res) => this.captureToken(res)),
        map((res) => this.publish(res.body!.data)),
        catchError((err) => {
          if (err.status === 404) {
            this.publishEmpty();
            return of(this.emptyCart());
          }
          return throwError(() => err);
        })
      );
  }

  addItem(payload: AddCartItemPayload): Observable<CartDto> {
    return this.http
      .post<ApiResponse<CartDto>>(
        `${environment.apiUrl}/cart/items`,
        {
          product_id: payload.productId,
          quantity: payload.quantity,
          notes: payload.notes ?? null,
          option_ids: payload.optionIds ?? [],
        },
        { headers: this.cartHeaders(), observe: 'response' }
      )
      .pipe(
        tap((res) => this.captureToken(res)),
        map((res) => this.publish(res.body!.data))
      );
  }

  updateQuantity(itemId: number, quantity: number): Observable<CartDto> {
    if (quantity <= 0) {
      return this.removeItem(itemId);
    }
    return this.http
      .patch<ApiResponse<CartDto>>(
        `${environment.apiUrl}/cart/items/${itemId}`,
        { quantity },
        { headers: this.cartHeaders(), observe: 'response' }
      )
      .pipe(
        tap((res) => this.captureToken(res)),
        map((res) => this.publish(res.body!.data))
      );
  }

  removeItem(itemId: number): Observable<CartDto> {
    return this.http
      .delete<ApiResponse<CartDto>>(`${environment.apiUrl}/cart/items/${itemId}`, {
        headers: this.cartHeaders(),
        observe: 'response',
      })
      .pipe(
        tap((res) => this.captureToken(res)),
        map((res) => this.publish(res.body!.data))
      );
  }

  clear(): Observable<CartDto> {
    return this.http
      .delete<ApiResponse<CartDto>>(`${environment.apiUrl}/cart`, {
        headers: this.cartHeaders(),
        observe: 'response',
      })
      .pipe(
        tap((res) => this.captureToken(res)),
        map((res) => this.publish(res.body!.data))
      );
  }

  /** Compatibility helpers used by older product-card */
  add(productId: number, name: string, unitPrice: number, slug?: string, quantity = 1): void {
    this.addItem({ productId, name, slug, quantity, unitPriceHint: unitPrice }).subscribe({
      error: () => undefined,
    });
  }

  remove(productId: number): void {
    const item = this.cart?.items.find((i) => i.product_id === productId);
    if (item) {
      this.removeItem(item.id).subscribe({ error: () => undefined });
    }
  }

  private cartHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ Accept: 'application/json' });
    const token = this.getGuestToken();
    if (token) {
      headers = headers.set('X-Cart-Token', token);
    }
    return headers;
  }

  private captureToken(res: HttpResponse<ApiResponse<CartDto>>): void {
    const fromHeader = res.headers.get('X-Cart-Token');
    const fromBody = res.body?.data?.guest_token;
    const token = fromHeader || fromBody;
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    }
  }

  private publish(cart: CartDto): CartDto {
    this.cartSubject.next(cart);
    const count = (cart.items ?? []).reduce((sum, i) => sum + Number(i.quantity), 0);
    this.itemCountSubject.next(count);
    return cart;
  }

  private publishEmpty(): void {
    this.publish(this.emptyCart());
  }

  private emptyCart(): CartDto {
    return {
      id: 0,
      items: [],
      subtotal: 0,
      discount_amount: 0,
      delivery_fee: 0,
      total: 0,
      warnings: [],
    };
  }
}

export type { CartItemDto, CartDto };
