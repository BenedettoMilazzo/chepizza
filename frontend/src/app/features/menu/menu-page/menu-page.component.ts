import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { Category, Product } from '../../../models';
import { CategoryService } from '../../../services/category.service';
import { LanguageService } from '../../../services/language.service';
import { ProductService } from '../../../services/product.service';
import { TableSessionService } from '../../../services/table-session.service';

@Component({
  selector: 'app-menu-page',
  templateUrl: './menu-page.component.html',
  styleUrls: ['./menu-page.component.scss'],
})
export class MenuPageComponent implements OnInit, OnDestroy {
  categories: Category[] = [];
  /** slug -> translated category name for current lang */
  categoryLabels: Record<string, string> = {};
  products: Product[] = [];
  selectedCategory: string | null = null;
  search = '';
  mode: string | null = null;
  loading = true;
  error: string | null = null;
  total = 0;
  tableNumber: number | null = null;

  private readonly search$ = new Subject<string>();
  private readonly destroy$ = new Subject<void>();
  private catI18nGen = 0;

  constructor(
    private readonly categoriesApi: CategoryService,
    private readonly productsApi: ProductService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly tableSession: TableSessionService,
    private readonly i18n: LanguageService
  ) {}

  ngOnInit(): void {
    this.tableNumber = this.tableSession.tableNumber;
    this.tableSession.table$.pipe(takeUntil(this.destroy$)).subscribe((t) => {
      this.tableNumber = t?.number ?? null;
    });

    this.categoriesApi.list().subscribe({
      next: (cats) => {
        this.categories = cats;
        void this.applyCategoryI18n();
      },
      error: () => (this.categories = []),
    });

    this.i18n.lang$.pipe(takeUntil(this.destroy$)).subscribe(() => {
      void this.applyCategoryI18n();
    });

    this.search$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((term) => {
        this.updateQuery({ search: term || null, page: null });
      });

    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const tavolo = params.get('tavolo');
      if (tavolo) {
        this.tableSession.setFromQuery(tavolo, params.get('t'));
      }
      this.selectedCategory = params.get('category');
      this.search = params.get('search') || params.get('q') || '';
      this.mode = params.get('mode');
      this.loadProducts();
    });
  }

  clearTable(): void {
    this.tableSession.clear();
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tavolo: null, t: null },
      queryParamsHandling: 'merge',
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadProducts(): void {
    this.loading = true;
    this.error = null;
    this.productsApi
      .list({
        category: this.selectedCategory || undefined,
        search: this.search || undefined,
        per_page: 48,
      })
      .subscribe({
        next: (res) => {
          this.products = res.items;
          this.total = res.meta?.total ?? res.items.length;
          this.loading = false;
        },
        error: () => {
          this.error = this.i18n.t('menu.load_error');
          this.products = [];
          this.loading = false;
        },
      });
  }

  selectCategory(slug: string | null): void {
    this.updateQuery({ category: slug, page: null });
  }

  onSearchInput(value: string): void {
    this.search = value;
    this.search$.next(value.trim());
  }

  clearFilters(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mode: this.mode || null },
    });
  }

  categoryLabel(cat: Category): string {
    return this.categoryLabels[cat.slug] || cat.name;
  }

  private async applyCategoryI18n(): Promise<void> {
    const gen = ++this.catI18nGen;
    const cats = this.categories;
    if (!cats.length) {
      this.categoryLabels = {};
      return;
    }
    if (this.i18n.lang === 'it') {
      const labels: Record<string, string> = {};
      cats.forEach((c) => {
        labels[c.slug] = c.name;
      });
      this.categoryLabels = labels;
      return;
    }
    const names = cats.map((c) => c.name);
    const translated = await this.i18n.translateTextsAsync(names);
    if (gen !== this.catI18nGen) {
      return;
    }
    const labels: Record<string, string> = {};
    cats.forEach((c, i) => {
      labels[c.slug] = translated[i] || c.name;
    });
    this.categoryLabels = labels;
  }

  private updateQuery(patch: Record<string, string | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        category: this.selectedCategory,
        search: this.search || null,
        mode: this.mode,
        ...patch,
      },
      queryParamsHandling: 'merge',
    });
  }
}
