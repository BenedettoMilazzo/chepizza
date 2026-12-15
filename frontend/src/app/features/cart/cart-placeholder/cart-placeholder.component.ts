import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of, Subscription } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Product } from '../../../models';
import { CartDto, CartItemDto, CartService } from '../../../services/cart.service';
import { ProductService } from '../../../services/product.service';
import { productImageUrl } from '../../../utils/media-url';

@Component({
  selector: 'app-cart-placeholder',
  templateUrl: './cart-placeholder.component.html',
  styleUrls: ['./cart-placeholder.component.scss'],
})
export class CartPlaceholderComponent implements OnInit, OnDestroy {
  cart: CartDto | null = null;
  loading = true;
  error: string | null = null;
  busyId: number | null = null;
  suggestions: Product[] = [];
  suggestionsLoading = false;
  private sub?: Subscription;
  private suggestSub?: Subscription;
  private lastSuggestKey = '';

  constructor(
    private readonly cartService: CartService,
    private readonly products: ProductService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.sub = this.cartService.cart$.subscribe((cart) => {
      this.cart = cart;
      this.loading = false;
      this.refreshSuggestions();
    });
    this.cartService.refresh().subscribe({
      next: () => (this.loading = false),
      error: () => {
        this.error = 'Impossibile caricare il carrello.';
        this.loading = false;
      },
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.suggestSub?.unsubscribe();
  }

  get items(): CartItemDto[] {
    return this.cart?.items ?? [];
  }

  itemImage(item: CartItemDto): string {
    const img = item.product?.image;
    return productImageUrl(img?.path, img?.url);
  }

  get subtotal(): number {
    return Number(this.cart?.subtotal ?? 0);
  }

  get total(): number {
    return Number(this.cart?.total ?? this.subtotal);
  }

  lineTotal(item: CartItemDto): number {
    return Number(item.line_total ?? Number(item.unit_price) * item.quantity);
  }

  changeQty(item: CartItemDto, delta: number): void {
    const qty = item.quantity + delta;
    this.busyId = item.id;
    this.cartService.updateQuantity(item.id, qty).subscribe({
      next: () => (this.busyId = null),
      error: () => {
        this.error = 'Aggiornamento quantità non riuscito.';
        this.busyId = null;
      },
    });
  }

  remove(item: CartItemDto): void {
    this.busyId = item.id;
    this.cartService.removeItem(item.id).subscribe({
      next: () => (this.busyId = null),
      error: () => {
        this.error = 'Rimozione non riuscita.';
        this.busyId = null;
      },
    });
  }

  clear(): void {
    this.cartService.clear().subscribe({
      error: () => (this.error = 'Svuotamento non riuscito.'),
    });
  }

  checkout(): void {
    void this.router.navigate(['/checkout']);
  }

  private refreshSuggestions(): void {
    const items = this.items;
    if (!items.length) {
      this.suggestions = [];
      this.suggestionsLoading = false;
      this.lastSuggestKey = '';
      this.suggestSub?.unsubscribe();
      return;
    }

    const inCartIds = new Set(
      items.map((i) => i.product?.id).filter((id): id is number => typeof id === 'number')
    );
    const categorySlugs = [
      ...new Set(
        items
          .map((i) => i.product?.category?.slug)
          .filter((s): s is string => !!s && s.trim().length > 0)
      ),
    ].sort();

    const key = `${[...inCartIds].sort().join(',')}|${categorySlugs.join(',')}`;
    if (key === this.lastSuggestKey && this.suggestions.length) {
      this.suggestions = this.suggestions.filter((p) => !inCartIds.has(p.id)).slice(0, 4);
      return;
    }
    this.lastSuggestKey = key;

    this.suggestSub?.unsubscribe();
    this.suggestionsLoading = true;

    const categoryCalls = categorySlugs.length
      ? categorySlugs.map((slug) =>
          this.products.list({ category: slug, available: true, per_page: 8 }).pipe(
            map((r) => r.items || []),
            catchError(() => of([] as Product[]))
          )
        )
      : [of([] as Product[])];

    const featuredCall = this.products
      .list({ featured: true, available: true, per_page: 8 })
      .pipe(
        map((r) => r.items || []),
        catchError(() => of([] as Product[]))
      );

    this.suggestSub = forkJoin({
      byCategory: forkJoin(categoryCalls).pipe(map((chunks) => chunks.flat())),
      featured: featuredCall,
    }).subscribe({
      next: ({ byCategory, featured }) => {
        const pick = (list: Product[]): Product[] => {
          const seen = new Set<number>();
          const out: Product[] = [];
          const ranked = [...list].sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
          for (const p of ranked) {
            if (!p?.id || inCartIds.has(p.id) || seen.has(p.id)) {
              continue;
            }
            seen.add(p.id);
            out.push(p);
            if (out.length >= 4) {
              break;
            }
          }
          return out;
        };

        let selected = pick(byCategory);
        if (selected.length < 4) {
          const pad = pick([...selected, ...featured]);
          selected = pad;
        }
        this.suggestions = selected.slice(0, 4);
        this.suggestionsLoading = false;
      },
      error: () => {
        this.suggestions = [];
        this.suggestionsLoading = false;
      },
    });
  }
}
