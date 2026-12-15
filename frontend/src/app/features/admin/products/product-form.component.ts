import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of, switchMap, map, Observable } from 'rxjs';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { AdminSupplement, CatalogLookupItem } from '../../../models/admin.model';
import { Category, ProductImage } from '../../../models';
import { extractErrorMessage, slugify } from '../admin-utils';
import { productImageUrl } from '../../../utils/media-url';

interface PendingImage {
  file: File;
  previewUrl: string;
  isPrimary: boolean;
}

@Component({
  selector: 'app-admin-product-form',
  templateUrl: './product-form.component.html',
  styleUrls: ['./product-form.component.scss'],
})
export class ProductFormComponent implements OnInit {
  loading = false;
  saving = false;
  uploading = false;
  error: string | null = null;
  categories: Category[] = [];
  productId: number | null = null;

  ingredients: CatalogLookupItem[] = [];
  allergens: CatalogLookupItem[] = [];
  supplements: AdminSupplement[] = [];

  selectedIngredientIds = new Set<number>();
  selectedAllergenIds = new Set<number>();
  selectedSupplementIds = new Set<number>();

  ingredientFilter = '';
  allergenFilter = '';
  supplementFilter = '';

  images: ProductImage[] = [];
  pendingImages: PendingImage[] = [];

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    slug: [''],
    category_id: [0 as number, [Validators.required, Validators.min(1)]],
    description: [''],
    short_description: [''],
    base_price: [0, [Validators.required, Validators.min(0)]],
    discount_percent: [0, [Validators.min(0), Validators.max(90)]],
    prep_minutes: [null as number | null],
    sort_order: [0],
    is_available: [true],
    is_featured: [false],
    is_visible: [true],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly admin: AdminService,
    private readonly notify: NotifyService,
    private readonly route: ActivatedRoute,
    private readonly router: Router
  ) {}

  get isEdit(): boolean {
    return this.productId != null;
  }

  get filteredIngredients(): CatalogLookupItem[] {
    return this.filterByName(this.ingredients, this.ingredientFilter);
  }

  get filteredAllergens(): CatalogLookupItem[] {
    return this.filterByName(this.allergens, this.allergenFilter);
  }

  get filteredSupplements(): AdminSupplement[] {
    return this.filterByName(this.supplements, this.supplementFilter);
  }

  ngOnInit(): void {
    this.loading = true;
    forkJoin({
      categories: this.admin.getCategories({ per_page: 100 }),
      ingredients: this.admin.getIngredientLookup(),
      allergens: this.admin.getAllergenLookup(),
      supplements: this.admin.getSupplements({ per_page: 200, is_active: 1 }),
    }).subscribe({
      next: ({ categories, ingredients, allergens, supplements }) => {
        this.categories = categories.data || [];
        this.ingredients = ingredients;
        this.allergens = allergens;
        this.supplements = (supplements.data || []).filter((s) => s.is_active !== false);
        this.loadProductIfNeeded();
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare i dati del catalogo.');
        this.notify.error(this.error);
      },
    });
  }

  private loadProductIfNeeded(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (!idParam || idParam === 'nuovo') {
      this.loading = false;
      return;
    }
    this.productId = Number(idParam);
    this.admin.getProduct(this.productId).subscribe({
      next: (p) => {
        this.form.patchValue({
          name: p.name,
          slug: p.slug,
          category_id: p.category_id,
          description: p.description || '',
          short_description: p.short_description || '',
          base_price: Number(p.base_price),
          discount_percent: Number(p.discount_percent) || 0,
          prep_minutes: p.prep_minutes,
          sort_order: p.sort_order,
          is_available: p.is_available,
          is_featured: p.is_featured,
          is_visible: p.is_visible,
        });
        this.selectedIngredientIds = new Set((p.ingredients || []).map((i) => i.id));
        this.selectedAllergenIds = new Set((p.allergens || []).map((a) => a.id));
        this.selectedSupplementIds = new Set((p.supplements || []).map((s) => s.id));
        this.images = [...(p.images || [])].sort(
          (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
        );
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Prodotto non trovato.');
        this.notify.error(this.error);
      },
    });
  }

  onNameBlur(): void {
    const slugCtrl = this.form.controls.slug;
    if (!slugCtrl.value && this.form.controls.name.value) {
      slugCtrl.setValue(slugify(this.form.controls.name.value));
    }
  }

  toggleId(set: Set<number>, id: number, checked: boolean): void {
    if (checked) {
      set.add(id);
    } else {
      set.delete(id);
    }
  }

  isSelected(set: Set<number>, id: number): boolean {
    return set.has(id);
  }

  private filterByName<T extends { name: string }>(items: T[], q: string): T[] {
    const needle = q.trim().toLowerCase();
    if (!needle) {
      return items;
    }
    return items.filter((i) => i.name.toLowerCase().includes(needle));
  }

  imageUrl(img: ProductImage): string {
    return productImageUrl(img.path, img.url);
  }

  onFilesSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    if (!files.length) {
      return;
    }
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        this.notify.warning(`«${file.name}» non è un’immagine.`);
        return;
      }
      const previewUrl = URL.createObjectURL(file);
      const isPrimary = this.images.length === 0 && this.pendingImages.length === 0;
      this.pendingImages = [...this.pendingImages, { file, previewUrl, isPrimary }];
    });
    input.value = '';
  }

  removePending(index: number): void {
    const item = this.pendingImages[index];
    if (item?.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
    const next = this.pendingImages.filter((_, i) => i !== index);
    if (item?.isPrimary && next.length) {
      next[0] = { ...next[0], isPrimary: true };
    }
    this.pendingImages = next;
  }

  markPendingPrimary(index: number): void {
    this.pendingImages = this.pendingImages.map((img, i) => ({
      ...img,
      isPrimary: i === index,
    }));
  }

  async removeImage(img: ProductImage): Promise<void> {
    if (!this.productId) {
      return;
    }
    const ok = await this.notify.confirm({
      title: 'Eliminare foto?',
      text: 'L’immagine verrà rimossa dal prodotto.',
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.uploading = true;
    this.admin.deleteProductImage(this.productId, img.id).subscribe({
      next: () => {
        this.images = this.images.filter((i) => i.id !== img.id);
        if (img.is_primary && this.images.length) {
          this.images = this.images.map((i, idx) => ({ ...i, is_primary: idx === 0 }));
        }
        this.uploading = false;
        this.notify.success('Foto eliminata.');
      },
      error: (err) => {
        this.uploading = false;
        this.notify.error(extractErrorMessage(err, 'Eliminazione foto non riuscita.'));
      },
    });
  }

  setPrimary(img: ProductImage): void {
    if (!this.productId || img.is_primary) {
      return;
    }
    this.uploading = true;
    this.admin.setPrimaryProductImage(this.productId, img.id).subscribe({
      next: () => {
        this.images = this.images.map((i) => ({ ...i, is_primary: i.id === img.id }));
        this.uploading = false;
        this.notify.success('Foto principale aggiornata.');
      },
      error: (err) => {
        this.uploading = false;
        this.notify.error(extractErrorMessage(err, 'Aggiornamento foto principale fallito.'));
      },
    });
  }

  private uploadPending(productId: number): Observable<unknown> {
    if (!this.pendingImages.length) {
      return of(null);
    }
    const uploads = this.pendingImages.map((pending, index) => {
      const fd = new FormData();
      fd.append('image', pending.file);
      const primary = pending.isPrimary || (this.images.length === 0 && index === 0);
      fd.append('is_primary', primary ? '1' : '0');
      fd.append('sort_order', String(this.images.length + index));
      return this.admin.uploadProductImage(productId, fd);
    });
    return forkJoin(uploads);
  }

  submit(): void {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      this.notify.warning('Controlla i campi obbligatori.');
      return;
    }
    this.saving = true;
    this.error = null;
    const raw = this.form.getRawValue();
    const payload = {
      ...raw,
      slug: raw.slug || slugify(raw.name),
      description: raw.description || raw.short_description || raw.name,
      short_description: raw.short_description || null,
      prep_minutes: raw.prep_minutes ?? null,
      ingredient_ids: Array.from(this.selectedIngredientIds),
      allergen_ids: Array.from(this.selectedAllergenIds),
      supplement_ids: Array.from(this.selectedSupplementIds),
    };

    const wasEdit = this.isEdit;
    const req$ = wasEdit
      ? this.admin.updateProduct(this.productId!, payload)
      : this.admin.createProduct(payload);

    req$
      .pipe(
        switchMap((res) => {
          const product = res.data;
          this.productId = product.id;
          return this.uploadPending(product.id).pipe(map(() => res));
        })
      )
      .subscribe({
        next: (res) => {
          this.saving = false;
          this.pendingImages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
          this.pendingImages = [];
          const push = (res.meta as Record<string, unknown> | null)?.['elencomenu_push'] as
            | { ok?: boolean; skipped?: boolean; message?: string }
            | undefined;
          if (push && push.ok === false && !push.skipped) {
            this.notify.warning(
              (wasEdit ? 'Prodotto aggiornato. ' : 'Prodotto creato. ') +
                (push.message || 'Sync elencomenu non riuscita.')
            );
          } else {
            this.notify.success(res.message || (wasEdit ? 'Prodotto aggiornato.' : 'Prodotto creato.'));
          }
          void this.router.navigateByUrl('/admin/prodotti');
        },
        error: (err) => {
          this.saving = false;
          this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
          this.notify.error(this.error);
        },
      });
  }
}
