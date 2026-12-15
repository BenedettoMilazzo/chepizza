import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Ingredient, Product, ProductOption, ProductOptionGroup } from '../../../models';
import { AuthService } from '../../../services/auth.service';
import { CartService } from '../../../services/cart.service';
import { LanguageService } from '../../../services/language.service';
import { ProductService } from '../../../services/product.service';
import { WishlistService } from '../../../services/wishlist.service';
import { productImageUrl } from '../../../utils/media-url';

@Component({
  selector: 'app-product-detail',
  templateUrl: './product-detail.component.html',
  styleUrls: ['./product-detail.component.scss'],
})
export class ProductDetailComponent implements OnInit, OnDestroy {
  product: Product | null = null;
  loading = true;
  error: string | null = null;
  submitting = false;
  added = false;
  quantity = 1;
  notes = '';
  /** option group id -> selected option ids */
  selected = new Map<number, number[]>();
  /** ingredient ids the customer removed */
  removedIngredientIds = new Set<number>();
  validationError: string | null = null;
  wishlisted = false;
  wishBusy = false;

  displayName = '';
  displayCat = '';
  displayDesc = '';

  private subs = new Subscription();
  private i18nGen = 0;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly productsApi: ProductService,
    private readonly cart: CartService,
    private readonly wishlist: WishlistService,
    private readonly auth: AuthService,
    private readonly i18n: LanguageService
  ) {}

  ngOnInit(): void {
    this.subs.add(
      this.wishlist.ids$.subscribe(() => {
        if (this.product?.id) {
          this.wishlisted = this.wishlist.isWishlisted(this.product.id);
        }
      })
    );
    this.subs.add(
      this.i18n.lang$.subscribe(() => {
        void this.applyI18n();
      })
    );
    const slug = this.route.snapshot.paramMap.get('slug');
    if (!slug) {
      this.error = 'Prodotto non specificato.';
      this.loading = false;
      return;
    }
    this.productsApi.getBySlug(slug).subscribe({
      next: (product) => {
        this.product = product;
        this.initSelections(product);
        this.wishlisted = this.wishlist.isWishlisted(product.id);
        this.loading = false;
        void this.applyI18n();
      },
      error: () => {
        this.error = 'Prodotto non trovato.';
        this.loading = false;
      },
    });
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  toggleWishlist(): void {
    if (!this.product?.id) {
      return;
    }
    if (!this.auth.isAuthenticated) {
      this.router.navigate(['/login'], {
        queryParams: { returnUrl: this.router.url || `/menu/${this.product.slug}` },
      });
      return;
    }
    if (this.wishBusy) {
      return;
    }
    this.wishBusy = true;
    const was = this.wishlisted;
    this.wishlist.optimisticToggleLocal(this.product.id);
    this.wishlisted = !was;
    this.wishlist.toggle(this.product.id, was).subscribe({
      next: () => {
        this.wishBusy = false;
        this.wishlisted = this.wishlist.isWishlisted(this.product!.id);
      },
      error: () => {
        this.wishlist.optimisticToggleLocal(this.product!.id);
        this.wishlisted = was;
        this.wishBusy = false;
      },
    });
  }

  get imageUrl(): string | null {
    const images = this.product?.images ?? [];
    const primary = images.find((i) => i.is_primary) ?? images[0];
    if (!primary) {
      return null;
    }
    return productImageUrl(primary.path, primary.url) || null;
  }

  get discountPercent(): number {
    return Math.max(0, Math.min(90, Number(this.product?.discount_percent) || 0));
  }

  get hasDiscount(): boolean {
    return this.discountPercent > 0;
  }

  get listPrice(): number {
    if (!this.product) {
      return 0;
    }
    return Number(this.product.base_price);
  }

  get basePrice(): number {
    if (!this.product) {
      return 0;
    }
    if (this.product.effective_price != null && this.product.effective_price !== '') {
      return Number(this.product.effective_price);
    }
    if (this.hasDiscount) {
      return Math.round(this.listPrice * (1 - this.discountPercent / 100) * 100) / 100;
    }
    return this.listPrice;
  }

  get optionsDelta(): number {
    if (!this.product?.option_groups) {
      return 0;
    }
    let sum = 0;
    for (const group of this.product.option_groups) {
      const ids = this.selected.get(group.id) ?? [];
      for (const opt of group.options ?? []) {
        if (ids.includes(opt.id)) {
          sum += Number(opt.price_delta);
        }
      }
    }
    return sum;
  }

  get unitPrice(): number {
    return this.basePrice + this.optionsDelta;
  }

  private async applyI18n(): Promise<void> {
    if (!this.product) {
      return;
    }
    const gen = ++this.i18nGen;
    const name = this.product.name || '';
    const cat = this.product.category?.name || '';
    const desc = this.product.description || this.product.short_description || '';
    if (this.i18n.lang === 'it') {
      this.displayName = name;
      this.displayCat = cat;
      this.displayDesc = desc;
      return;
    }
    const batch = [name, cat, desc].filter((t) => !!t?.trim());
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
    this.displayCat = cat ? map.get(cat) || cat : '';
    this.displayDesc = desc ? map.get(desc) || desc : '';
  }

  get lineTotal(): number {
    return this.unitPrice * this.quantity;
  }

  /** Option groups excluding the synced «Supplementi» group (shown as select). */
  get otherOptionGroups(): ProductOptionGroup[] {
    return (this.product?.option_groups ?? []).filter((g) => !this.isSupplementsGroup(g));
  }

  get supplementsGroup(): ProductOptionGroup | null {
    return (this.product?.option_groups ?? []).find((g) => this.isSupplementsGroup(g)) ?? null;
  }

  get visibleIngredients(): Ingredient[] {
    return (this.product?.ingredients ?? []).filter((ing) => !this.removedIngredientIds.has(ing.id));
  }

  get removableIngredients(): Ingredient[] {
    return (this.product?.ingredients ?? []).filter((ing) => this.isRemovable(ing));
  }

  private isSupplementsGroup(group: ProductOptionGroup): boolean {
    return (group.name || '').trim().toLowerCase() === 'supplementi';
  }

  isRemovable(ing: Ingredient): boolean {
    const flag = ing.pivot?.is_removable;
    return flag === undefined || flag === null ? true : !!flag;
  }

  private initSelections(product: Product): void {
    this.selected.clear();
    this.removedIngredientIds.clear();
    for (const group of product.option_groups ?? []) {
      const available = (group.options ?? []).filter((o) => o.is_available);
      if (group.is_required && group.min_select >= 1 && available.length) {
        this.selected.set(group.id, [available[0].id]);
      } else {
        this.selected.set(group.id, []);
      }
    }
  }

  removeIngredient(ing: Ingredient): void {
    if (!this.isRemovable(ing)) {
      return;
    }
    this.removedIngredientIds.add(ing.id);
  }

  restoreIngredient(ing: Ingredient): void {
    this.removedIngredientIds.delete(ing.id);
  }

  isSelected(groupId: number, optionId: number): boolean {
    return (this.selected.get(groupId) ?? []).includes(optionId);
  }

  toggleOption(group: ProductOptionGroup, option: ProductOption): void {
    if (!option.is_available) {
      return;
    }
    const current = [...(this.selected.get(group.id) ?? [])];
    const idx = current.indexOf(option.id);
    const max = Math.max(group.max_select || 1, 1);

    if (max === 1) {
      this.selected.set(group.id, [option.id]);
      this.validationError = null;
      return;
    }

    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      if (current.length >= max) {
        current.shift();
      }
      current.push(option.id);
    }
    this.selected.set(group.id, current);
    this.validationError = null;
  }

  availableSupplements(group: ProductOptionGroup): ProductOption[] {
    const selected = new Set(this.selected.get(group.id) ?? []);
    return (group.options ?? []).filter((o) => !selected.has(o.id));
  }

  selectedSupplementOptions(group: ProductOptionGroup): ProductOption[] {
    const ids = this.selected.get(group.id) ?? [];
    const byId = new Map((group.options ?? []).map((o) => [o.id, o]));
    return ids.map((id) => byId.get(id)).filter((o): o is ProductOption => !!o);
  }

  addSupplementFromSelect(group: ProductOptionGroup, event: Event): void {
    const select = event.target as HTMLSelectElement;
    const id = Number(select.value);
    select.value = '';
    if (!id) {
      return;
    }
    const option = (group.options ?? []).find((o) => o.id === id);
    if (!option || !option.is_available) {
      return;
    }
    const current = [...(this.selected.get(group.id) ?? [])];
    if (current.includes(id)) {
      return;
    }
    const max = Math.max(group.max_select || 99, 1);
    if (current.length >= max) {
      this.validationError = `Puoi selezionare al massimo ${max} supplementi.`;
      return;
    }
    current.push(id);
    this.selected.set(group.id, current);
    this.validationError = null;
  }

  removeSupplement(group: ProductOptionGroup, option: ProductOption): void {
    const current = (this.selected.get(group.id) ?? []).filter((id) => id !== option.id);
    this.selected.set(group.id, current);
    this.validationError = null;
  }

  changeQuantity(delta: number): void {
    this.quantity = Math.min(99, Math.max(1, this.quantity + delta));
  }

  private buildNotes(): string {
    const parts: string[] = [];
    const removed = (this.product?.ingredients ?? []).filter((i) => this.removedIngredientIds.has(i.id));
    if (removed.length) {
      parts.push('Senza: ' + removed.map((i) => i.name).join(', '));
    }
    const manual = this.notes.trim();
    if (manual) {
      parts.push(manual);
    }
    return parts.join(' — ');
  }

  private validateGroups(): boolean {
    if (!this.product) {
      return false;
    }
    for (const group of this.product.option_groups ?? []) {
      const count = (this.selected.get(group.id) ?? []).length;
      if (group.is_required && count < Math.max(group.min_select, 1)) {
        this.validationError = `Seleziona un’opzione per “${group.name}”.`;
        return false;
      }
      if (count < group.min_select) {
        this.validationError = `“${group.name}”: seleziona almeno ${group.min_select} opzioni.`;
        return false;
      }
      if (group.max_select > 0 && count > group.max_select) {
        this.validationError = `“${group.name}”: massimo ${group.max_select} opzioni.`;
        return false;
      }
    }
    this.validationError = null;
    return true;
  }

  addToCart(): void {
    if (!this.product || this.submitting) {
      return;
    }
    if (!this.product.is_available) {
      this.validationError = 'Prodotto non disponibile.';
      return;
    }
    if (!this.validateGroups()) {
      return;
    }

    const optionIds = Array.from(this.selected.values()).flat();
    this.submitting = true;
    this.cart
      .addItem({
        productId: this.product.id,
        name: this.displayName || this.product.name,
        slug: this.product.slug,
        quantity: this.quantity,
        notes: this.buildNotes() || undefined,
        optionIds,
        unitPriceHint: this.unitPrice,
      })
      .subscribe({
        next: () => {
          this.submitting = false;
          this.added = true;
          setTimeout(() => (this.added = false), 1500);
        },
        error: (err) => {
          this.submitting = false;
          this.validationError =
            err?.error?.message || 'Impossibile aggiungere al carrello. Riprova.';
        },
      });
  }

  goToCart(): void {
    void this.router.navigate(['/carrello']);
  }
}
