import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Product } from '../../../models';
import { AuthService } from '../../../services/auth.service';
import { CartService } from '../../../services/cart.service';
import { LanguageService } from '../../../services/language.service';
import { WishlistService } from '../../../services/wishlist.service';
import { productImageUrl } from '../../../utils/media-url';

@Component({
  selector: 'app-product-card',
  templateUrl: './product-card.component.html',
  styleUrls: ['./product-card.component.scss'],
})
export class ProductCardComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) product!: Product;
  /** `fk` = FoodKing circular card used on home Popular Delicious Foods */
  @Input() variant: 'default' | 'fk' = 'default';

  added = false;
  wishlisted = false;
  wishBusy = false;

  displayName = '';
  displayDesc = '';
  displayCat = '';
  labelAdd = 'Aggiungi';
  labelAdded = 'Aggiunto';
  labelAddCart = 'Aggiungi al carrello';

  private subs = new Subscription();
  private i18nGen = 0;

  constructor(
    private readonly cart: CartService,
    private readonly wishlist: WishlistService,
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly i18n: LanguageService
  ) {}

  ngOnInit(): void {
    this.subs.add(
      this.wishlist.ids$.subscribe(() => {
        this.wishlisted = this.wishlist.isWishlisted(this.product?.id);
      })
    );
    this.subs.add(
      this.i18n.lang$.subscribe(() => {
        void this.applyI18n();
      })
    );
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['product']) {
      void this.applyI18n();
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get imageUrl(): string | null {
    const images = this.product.images ?? [];
    const primary = images.find((i) => i.is_primary) ?? images[0];
    if (!primary) {
      return null;
    }
    return productImageUrl(primary.path, primary.url) || null;
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (!img || img.dataset['fallback'] === '1') {
      return;
    }
    img.dataset['fallback'] = '1';
    img.src = '/media/brand/fk/pizza.png';
  }

  get discountPercent(): number {
    return Math.max(0, Math.min(90, Number(this.product.discount_percent) || 0));
  }

  get hasDiscount(): boolean {
    return this.discountPercent > 0;
  }

  get listPrice(): number {
    return typeof this.product.base_price === 'string'
      ? parseFloat(this.product.base_price)
      : Number(this.product.base_price);
  }

  get price(): number {
    if (this.product.effective_price != null && this.product.effective_price !== '') {
      return Number(this.product.effective_price);
    }
    if (this.hasDiscount) {
      return Math.round(this.listPrice * (1 - this.discountPercent / 100) * 100) / 100;
    }
    return this.listPrice;
  }

  addToCart(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.cart.add(this.product.id, this.displayName || this.product.name, this.price, this.product.slug);
    this.added = true;
    setTimeout(() => (this.added = false), 1200);
  }

  toggleWishlist(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.auth.isAuthenticated) {
      const returnUrl = this.router.url || '/menu';
      this.router.navigate(['/login'], { queryParams: { returnUrl } });
      return;
    }
    if (this.wishBusy || !this.product?.id) {
      return;
    }
    this.wishBusy = true;
    const was = this.wishlisted;
    this.wishlist.optimisticToggleLocal(this.product.id);
    this.wishlisted = !was;
    this.wishlist.toggle(this.product.id, was).subscribe({
      next: () => {
        this.wishBusy = false;
        this.wishlisted = this.wishlist.isWishlisted(this.product.id);
      },
      error: () => {
        this.wishlist.optimisticToggleLocal(this.product.id);
        this.wishlisted = was;
        this.wishBusy = false;
      },
    });
  }

  private async applyI18n(): Promise<void> {
    if (!this.product) {
      return;
    }
    const gen = ++this.i18nGen;
    this.labelAdd = this.i18n.t('common.add');
    this.labelAdded = this.i18n.t('common.added');
    this.labelAddCart = this.i18n.t('common.add_cart');
    const name = this.product.name || '';
    const desc = this.product.short_description || '';
    const cat = this.product.category?.name || '';
    if (this.i18n.lang === 'it') {
      this.displayName = name;
      this.displayDesc = desc || this.i18n.t('product.default_desc');
      this.displayCat = cat;
      return;
    }
    const batch = [name, desc, cat].filter((t) => !!t?.trim());
    const map = new Map<string, string>();
    if (batch.length) {
      const translated = await this.i18n.translateTextsAsync(batch);
      if (gen !== this.i18nGen) {
        return;
      }
      batch.forEach((t, i) => map.set(t, translated[i] || t));
    }
    if (gen !== this.i18nGen) {
      return;
    }
    this.displayName = map.get(name) || name;
    this.displayDesc = (desc ? map.get(desc) || desc : '') || this.i18n.t('product.default_desc');
    this.displayCat = cat ? map.get(cat) || cat : '';
  }
}
