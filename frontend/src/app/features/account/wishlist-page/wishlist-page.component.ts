import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { WishlistDto, WishlistItemDto, WishlistProduct } from '../../../models/wishlist.model';
import { CartService } from '../../../services/cart.service';
import { WishlistService } from '../../../services/wishlist.service';
import { productImageUrl } from '../../../utils/media-url';

@Component({
  selector: 'app-wishlist-page',
  templateUrl: './wishlist-page.component.html',
  styleUrls: ['./wishlist-page.component.scss'],
})
export class WishlistPageComponent implements OnInit, OnDestroy {
  loading = true;
  error: string | null = null;
  items: WishlistItemDto[] = [];
  busyId: number | null = null;
  private subs = new Subscription();

  constructor(
    private readonly wishlist: WishlistService,
    private readonly cart: CartService
  ) {}

  ngOnInit(): void {
    this.subs.add(
      this.wishlist.wishlist$.subscribe((data) => {
        if (data) {
          this.items = data.items ?? [];
        }
      })
    );
    this.reload();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  reload(): void {
    this.loading = true;
    this.error = null;
    this.wishlist.refresh().subscribe({
      next: (data: WishlistDto) => {
        this.items = data.items ?? [];
        this.loading = false;
      },
      error: () => {
        this.error = 'Impossibile caricare i preferiti.';
        this.loading = false;
      },
    });
  }

  imageUrl(product: WishlistProduct | null | undefined): string | null {
    if (!product?.image) {
      return null;
    }
    return productImageUrl(product.image.path, product.image.url) || null;
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (!img || img.dataset['fallback'] === '1') {
      return;
    }
    img.dataset['fallback'] = '1';
    img.src = '/media/brand/fk/pizza.png';
  }

  remove(productId: number): void {
    this.busyId = productId;
    this.wishlist.remove(productId).subscribe({
      next: (data) => {
        this.items = data.items ?? [];
        this.busyId = null;
      },
      error: () => {
        this.busyId = null;
        this.error = 'Rimozione non riuscita.';
      },
    });
  }

  addToCart(item: WishlistItemDto): void {
    const p = item.product;
    if (!p) {
      return;
    }
    const price = typeof p.base_price === 'string' ? parseFloat(p.base_price) : Number(p.base_price);
    this.cart.add(p.id, p.name, price, p.slug);
  }

  clearAll(): void {
    if (!this.items.length) {
      return;
    }
    this.busyId = -1;
    this.wishlist.clear().subscribe({
      next: (data) => {
        this.items = data.items ?? [];
        this.busyId = null;
      },
      error: () => {
        this.busyId = null;
        this.error = 'Svuotamento non riuscito.';
      },
    });
  }
}
