import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { WishlistDto, WishlistItemDto } from '../models/wishlist.model';

@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly wishlistSubject = new BehaviorSubject<WishlistDto | null>(null);
  readonly wishlist$ = this.wishlistSubject.asObservable();

  private readonly idsSubject = new BehaviorSubject<Set<number>>(new Set());
  readonly ids$ = this.idsSubject.asObservable();

  private readonly itemCountSubject = new BehaviorSubject<number>(0);
  readonly itemCount$ = this.itemCountSubject.asObservable();

  private loaded = false;

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService
  ) {
    this.auth.currentUser$.subscribe((user) => {
      if (user) {
        this.refreshIds().subscribe({ error: () => undefined });
      } else {
        this.clearLocal();
      }
    });
  }

  get itemCount(): number {
    return this.itemCountSubject.value;
  }

  get ids(): Set<number> {
    return this.idsSubject.value;
  }

  isWishlisted(productId: number): boolean {
    return this.idsSubject.value.has(productId);
  }

  refresh(): Observable<WishlistDto> {
    if (!this.auth.isAuthenticated) {
      this.clearLocal();
      return of({ items: [], count: 0 });
    }
    return this.api.get<WishlistDto>('/wishlist').pipe(
      map((res) => res.data),
      tap((data) => this.publish(data)),
      catchError((err) => {
        if (err.status === 401) {
          this.clearLocal();
          return of({ items: [], count: 0 });
        }
        return throwError(() => err);
      })
    );
  }

  refreshIds(): Observable<number[]> {
    if (!this.auth.isAuthenticated) {
      this.clearLocal();
      return of([]);
    }
    return this.api.get<{ ids: number[] }>('/wishlist/ids').pipe(
      map((res) => res.data?.ids ?? []),
      tap((ids) => {
        this.idsSubject.next(new Set(ids.map((id) => Number(id))));
        this.itemCountSubject.next(ids.length);
        this.loaded = true;
      }),
      catchError((err) => {
        if (err.status === 401) {
          this.clearLocal();
          return of([]);
        }
        return throwError(() => err);
      })
    );
  }

  add(productId: number): Observable<WishlistDto> {
    return this.api.post<WishlistDto>('/wishlist/items', { product_id: productId }).pipe(
      map((res) => res.data),
      tap((data) => this.publish(data))
    );
  }

  remove(productId: number): Observable<WishlistDto> {
    return this.api.delete<WishlistDto>(`/wishlist/items/${productId}`).pipe(
      map((res) => res.data),
      tap((data) => this.publish(data))
    );
  }

  clear(): Observable<WishlistDto> {
    return this.api.delete<WishlistDto>('/wishlist').pipe(
      map((res) => res.data),
      tap((data) => this.publish(data))
    );
  }

  /**
   * Toggle wishlist; caller handles guest redirect.
   * Pass `wasWishlisted` when using optimisticToggleLocal first — otherwise
   * the local flip would make toggle() call remove instead of add.
   */
  toggle(productId: number, wasWishlisted?: boolean): Observable<WishlistDto> {
    const onList = wasWishlisted ?? this.isWishlisted(productId);
    if (onList) {
      return this.remove(productId);
    }
    return this.add(productId);
  }

  /** Optimistic local flip while request is in flight (optional UX). */
  optimisticToggleLocal(productId: number): void {
    const next = new Set(this.idsSubject.value);
    if (next.has(productId)) {
      next.delete(productId);
    } else {
      next.add(productId);
    }
    this.idsSubject.next(next);
    this.itemCountSubject.next(next.size);
  }

  clearLocal(): void {
    this.wishlistSubject.next(null);
    this.idsSubject.next(new Set());
    this.itemCountSubject.next(0);
    this.loaded = false;
  }

  private publish(data: WishlistDto): WishlistDto {
    const items: WishlistItemDto[] = data?.items ?? [];
    const ids = new Set(items.map((i) => Number(i.product_id)));
    this.wishlistSubject.next({ items, count: data?.count ?? items.length });
    this.idsSubject.next(ids);
    this.itemCountSubject.next(ids.size);
    this.loaded = true;
    return { items, count: ids.size };
  }
}
