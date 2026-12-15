import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import {
  Category,
  HomeSection,
  HomeTemplate,
  OpeningHour,
  Product,
  RestaurantInfo,
} from '../../../models';
import { CategoryService } from '../../../services/category.service';
import {
  GoogleReviewItem,
  GoogleReviewsPayload,
  GoogleReviewsService,
} from '../../../services/google-reviews.service';
import { ProductService } from '../../../services/product.service';
import { RestaurantSettingsService } from '../../../services/restaurant-settings.service';

const DAY_NAMES = [
  'Domenica',
  'Lunedì',
  'Martedì',
  'Mercoledì',
  'Giovedì',
  'Venerdì',
  'Sabato',
];

@Component({
  selector: 'app-home-page',
  templateUrl: './home-page.component.html',
  styleUrls: ['./home-page.component.scss'],
})
export class HomePageComponent implements OnInit, OnDestroy {
  @ViewChild('catCarousel') catCarousel?: ElementRef<HTMLElement>;

  categories: Category[] = [];
  featured: Product[] = [];
  filteredFeatured: Product[] = [];
  restaurant: RestaurantInfo | null = null;
  openingHours: OpeningHour[] = [];
  loading = true;
  filterLoading = false;
  error: string | null = null;
  activeFilter = 'all';
  heroIndex = 0;
  catDotIndex = 0;
  comboIndex = 0;

  private heroTimer: ReturnType<typeof setInterval> | null = null;
  private catTimer: ReturnType<typeof setInterval> | null = null;
  private comboTimer: ReturnType<typeof setInterval> | null = null;
  private readonly catPageSize = 4;

  private sectionMap = new Map<string, HomeSection>();

  readonly combos = [
    {
      title: 'Box fritti & drink',
      text: '30% off · 4 pezzi hot crispy + 8 ali + bibita',
      discount: '30% off',
      image: 'assets/brand/fk/grilled.png',
      link: '/menu',
      queryParams: { category: 'fritti' } as Record<string, string>,
    },
    {
      title: 'Pizza + bibita',
      text: '20% off · pizza classica con drink a scelta',
      discount: '20% off',
      image: 'assets/brand/fk/pizza.png',
      link: '/menu',
      queryParams: { category: 'pizze-classiche' } as Record<string, string>,
    },
    {
      title: 'Burger combo',
      text: '2 hamburger + drinks & salsa',
      discount: '2+1',
      image: 'assets/brand/fk/burger.png',
      link: '/menu',
      queryParams: { category: 'hamburger' } as Record<string, string>,
    },
  ];

  heroSlides = [
    {
      eyebrow: 'Fast food',
      kicker: 'croccante, ogni morso un gusto',
      titleLine1: 'Pizza',
      titleLine2: 'deliziosa',
      watermark: 'PIZZA',
      image: 'assets/brand/gallery-pizza.webp',
      alt: 'Pizza Che Pizza Catania',
      offer: '-20%',
      link: '/menu',
      queryParams: { category: 'pizze-classiche' } as Record<string, string>,
    },
    {
      eyebrow: 'Fast food',
      kicker: 'croccante, ogni morso un gusto',
      titleLine1: 'Burger',
      titleLine2: 'special',
      watermark: 'BURGER',
      image: 'assets/brand/feature-burger.webp',
      alt: 'Hamburger Che Pizza',
      offer: 'HOT',
      link: '/menu',
      queryParams: { category: 'hamburger' } as Record<string, string>,
    },
    {
      eyebrow: 'Fast food',
      kicker: 'croccante, ogni morso un gusto',
      titleLine1: 'Senza',
      titleLine2: 'glutine',
      watermark: 'FRESH',
      image: 'assets/brand/feature-celiaci.webp',
      alt: 'Pizze senza glutine',
      offer: 'GF',
      link: '/menu',
      queryParams: { category: 'senza-glutine' } as Record<string, string>,
    },
  ];

  heroFeatures = [
    {
      icon: 'bi-award',
      title: 'Qualità top',
      text: 'Ingredienti freschi e selezionati ogni giorno.',
    },
    {
      icon: 'bi-journal-richtext',
      title: 'Ricette originali',
      text: 'Classiche, gourmet, senza glutine e bordo ripieno.',
    },
    {
      icon: 'bi-lightning-charge',
      title: 'Consegna veloce',
      text: 'Delivery a Catania e asporto in Via Padova.',
    },
  ];

  reviews: Array<{
    name: string;
    text: string;
    rating: number;
    photo?: string | null;
    relative_time?: string | null;
    author_url?: string | null;
  }> = [
    {
      name: 'Roberta',
      text: 'Pizza buonissima, impasto leggero e ingredienti di qualità. Ideale anche per asporto.',
      rating: 5,
    },
    {
      name: 'Francesco',
      text: 'Location semplice, personale gentile. Le pizze senza glutine sono una garanzia.',
      rating: 5,
    },
    {
      name: 'Giulia',
      text: 'Consegna a domicilio puntuale. Bordo ripieno e hamburger da provare.',
      rating: 4,
    },
  ];
  reviewsSource: 'manual' | 'google' = 'manual';
  googleReviewsMeta: Pick<GoogleReviewsPayload, 'name' | 'rating' | 'user_ratings_total' | 'maps_url'> | null =
    null;
  reviewsLoading = false;

  features = [
    {
      icon: 'bi-award',
      title: 'Qualità top',
      text: 'Ingredienti freschi e selezionati per ogni ordine.',
    },
    {
      icon: 'bi-journal-richtext',
      title: 'Ricette originali',
      text: 'Classiche, gourmet, senza glutine e bordo ripieno.',
    },
    {
      icon: 'bi-lightning-charge',
      title: 'Consegna veloce',
      text: 'Delivery a Catania e asporto in Via Padova.',
    },
    {
      icon: 'bi-leaf',
      title: '100% freschi',
      text: 'Preparati al momento, caldi e pronti da gustare.',
    },
  ];

  marqueeItems = ['PIZZA', 'BURGER', 'SENZA GLUTINE', 'BORDO RIPIENO', 'DELIVERY', 'ASPORTO'];

  constructor(
    private readonly categoriesApi: CategoryService,
    private readonly productsApi: ProductService,
    private readonly settingsApi: RestaurantSettingsService,
    private readonly googleReviewsApi: GoogleReviewsService
  ) {}

  get categoryDots(): number[] {
    const pages = Math.max(1, Math.ceil(this.categories.length / this.catPageSize));
    return Array.from({ length: pages }, (_, i) => i);
  }

  get visibleCombos() {
    const a = this.combos[this.comboIndex % this.combos.length];
    const b = this.combos[(this.comboIndex + 1) % this.combos.length];
    return [a, b];
  }

  ngOnInit(): void {
    this.load();
    this.heroTimer = setInterval(() => this.nextHeroSlide(), 5500);
    this.catTimer = setInterval(() => this.nextCategoryPage(), 4500);
    this.comboTimer = setInterval(() => this.nextCombo(), 5000);
  }

  ngOnDestroy(): void {
    if (this.heroTimer) {
      clearInterval(this.heroTimer);
      this.heroTimer = null;
    }
    if (this.catTimer) {
      clearInterval(this.catTimer);
      this.catTimer = null;
    }
    if (this.comboTimer) {
      clearInterval(this.comboTimer);
      this.comboTimer = null;
    }
  }

  goCombo(index: number): void {
    this.comboIndex = index % this.combos.length;
  }

  nextCombo(): void {
    this.comboIndex = (this.comboIndex + 1) % this.combos.length;
  }

  prevCombo(): void {
    this.comboIndex = (this.comboIndex - 1 + this.combos.length) % this.combos.length;
  }

  goHeroSlide(index: number): void {
    this.heroIndex = index;
  }

  nextHeroSlide(): void {
    if (!this.heroSlides.length) {
      return;
    }
    this.heroIndex = (this.heroIndex + 1) % this.heroSlides.length;
  }

  goCategoryPage(index: number): void {
    this.catDotIndex = index;
    const el = this.catCarousel?.nativeElement;
    if (!el) {
      return;
    }
    const card = el.querySelector('.catagory-product-card') as HTMLElement | null;
    const gap = 24;
    const cardWidth = card ? card.offsetWidth + gap : 280;
    el.scrollTo({ left: index * this.catPageSize * cardWidth, behavior: 'smooth' });
  }

  nextCategoryPage(): void {
    if (!this.categoryDots.length) {
      return;
    }
    const next = (this.catDotIndex + 1) % this.categoryDots.length;
    this.goCategoryPage(next);
  }

  get filterCategories(): Category[] {
    return this.categories.slice(0, 5);
  }

  setFilter(slug: string): void {
    if (this.activeFilter === slug) {
      return;
    }
    this.activeFilter = slug;
    this.loadFiltered();
  }

  private loadFiltered(): void {
    this.filterLoading = true;
    const params =
      this.activeFilter === 'all'
        ? { featured: 1 as const, per_page: 8 }
        : { category: this.activeFilter, per_page: 8 };

    this.productsApi.list(params).subscribe({
      next: (res) => {
        this.filteredFeatured = res.items;
        if (this.activeFilter === 'all') {
          this.featured = res.items;
        }
        this.filterLoading = false;
      },
      error: () => {
        this.filterLoading = false;
      },
    });
  }

  load(): void {
    this.loading = true;
    this.error = null;

    let pending = 3;
    const done = () => {
      pending -= 1;
      if (pending <= 0) {
        this.loading = false;
      }
    };

    this.categoriesApi.list().subscribe({
      next: (cats) => {
        this.categories = cats;
        done();
      },
      error: () => {
        this.error = 'Impossibile caricare le categorie.';
        done();
      },
    });

    this.productsApi.list({ featured: 1, per_page: 8 }).subscribe({
      next: (res) => {
        this.featured = res.items;
        this.filteredFeatured = res.items;
        done();
      },
      error: () => {
        this.error = 'Impossibile caricare i prodotti in evidenza.';
        done();
      },
    });

    this.settingsApi.get().subscribe({
      next: (payload) => {
        this.restaurant = payload.settings.restaurant ?? null;
        this.openingHours = payload.opening_hours ?? [];
        const home = (payload.settings as Record<string, unknown>)['home_template'] as HomeTemplate | undefined;
        if (home) {
          this.applyHomeTemplate(home);
        }
        done();
      },
      error: () => done(),
    });
  }

  isSectionEnabled(id: string): boolean {
    const section = this.sectionMap.get(id);
    if (!section) {
      return true;
    }
    return section.enabled !== false;
  }

  sectionCopy(id: string, key: string, fallback = ''): string {
    const content = this.sectionMap.get(id)?.content;
    const value = content?.[key];
    return typeof value === 'string' && value.length ? value : fallback;
  }

  private applyHomeTemplate(home: HomeTemplate): void {
    this.sectionMap.clear();
    (home.sections || []).forEach((section) => {
      if (section?.id) {
        this.sectionMap.set(section.id, section);
      }
    });

    const hero = this.sectionMap.get('hero');
    if (hero?.content) {
      const slides = hero.content['slides'];
      if (Array.isArray(slides)) {
        if (!slides.length) {
          this.heroSlides = [];
          this.heroIndex = 0;
        } else {
          this.heroSlides = slides.map((raw) => {
            const s = (raw || {}) as Record<string, unknown>;
            const qp = (s['query_params'] || {}) as Record<string, string>;
            return {
              eyebrow: String(s['eyebrow'] ?? 'Fast food'),
              kicker: String(s['kicker'] ?? ''),
              titleLine1: String(s['title_line1'] ?? ''),
              titleLine2: String(s['title_line2'] ?? ''),
              watermark: String(s['watermark'] ?? ''),
              image: String(s['image'] ?? 'assets/brand/gallery-pizza.webp'),
              alt: String(s['alt'] ?? ''),
              offer: String(s['offer'] ?? ''),
              link: String(s['link'] ?? '/menu'),
              queryParams: qp,
            };
          });
          this.heroIndex = 0;
        }
      }
      const features = hero.content['features'];
      if (Array.isArray(features) && features.length) {
        this.heroFeatures = features.map((raw) => {
          const f = (raw || {}) as Record<string, unknown>;
          return {
            icon: String(f['icon'] ?? 'bi-award'),
            title: String(f['title'] ?? ''),
            text: String(f['text'] ?? ''),
          };
        });
      }
    }

    const why = this.sectionMap.get('why_us');
    const whyFeatures = why?.content?.['features'];
    if (Array.isArray(whyFeatures) && whyFeatures.length) {
      this.features = whyFeatures.map((raw) => {
        const f = (raw || {}) as Record<string, unknown>;
        return {
          icon: String(f['icon'] ?? 'bi-award'),
          title: String(f['title'] ?? ''),
          text: String(f['text'] ?? ''),
        };
      });
    }

    const reviews = this.sectionMap.get('reviews');
    const source = String(reviews?.content?.['source'] ?? 'manual').toLowerCase();
    this.reviewsSource = source === 'google' ? 'google' : 'manual';

    const reviewItems = reviews?.content?.['items'];
    if (Array.isArray(reviewItems) && reviewItems.length) {
      this.reviews = reviewItems.map((raw) => {
        const r = (raw || {}) as Record<string, unknown>;
        return {
          name: String(r['name'] ?? ''),
          text: String(r['text'] ?? ''),
          rating: Number(r['rating'] ?? 5) || 5,
        };
      });
    }

    if (this.reviewsSource === 'google') {
      this.loadGoogleReviews();
    }

    const marquee = this.sectionMap.get('marquee');
    const marqueeItems = marquee?.content?.['items'];
    if (Array.isArray(marqueeItems) && marqueeItems.length) {
      this.marqueeItems = marqueeItems.map((i) => String(i));
    }
  }

  private loadGoogleReviews(): void {
    this.reviewsLoading = true;
    this.googleReviewsApi.get().subscribe({
      next: (payload) => {
        this.reviewsLoading = false;
        if (payload.error || !payload.reviews?.length) {
          return;
        }
        this.googleReviewsMeta = {
          name: payload.name,
          rating: payload.rating,
          user_ratings_total: payload.user_ratings_total,
          maps_url: payload.maps_url,
        };
        this.reviews = payload.reviews.map((r: GoogleReviewItem) => ({
          name: r.name,
          text: r.text,
          rating: Math.max(1, Math.min(5, Number(r.rating) || 5)),
          photo: r.photo || null,
          relative_time: r.relative_time || null,
          author_url: r.author_url || null,
        }));
      },
      error: () => {
        this.reviewsLoading = false;
      },
    });
  }

  starList(rating: number): number[] {
    const n = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return Array.from({ length: n }, (_, i) => i);
  }

  dayName(day: number): string {
    return DAY_NAMES[day] ?? '';
  }

  formatHour(value: string | null): string {
    return value ? value.slice(0, 5) : '—';
  }

  categoryIcon(slug: string): string {
    const map: Record<string, string> = {
      pizze: 'bi-fire',
      'pizze-classiche': 'bi-fire',
      'pizze-speciali': 'bi-stars',
      'senza-glutine': 'bi-heart',
      hamburger: 'bi-cup-hot',
      fritti: 'bi-egg-fried',
      bevande: 'bi-cup-straw',
      dolci: 'bi-cake2',
      contorni: 'bi-basket',
      box: 'bi-box-seam',
      combo: 'bi-gift',
      'bordo-ripieno': 'bi-circle',
    };
    return map[slug] || 'bi-grid';
  }

  categoryImage(cat: Category, index = 0): string {
    if (cat.image_path) {
      return cat.image_path.startsWith('http') || cat.image_path.startsWith('/')
        ? cat.image_path
        : `/storage/${cat.image_path}`;
    }
    const map: Record<string, string> = {
      pizze: 'assets/brand/fk/pizza.png',
      'pizze-classiche': 'assets/brand/fk/pizza.png',
      'pizze-speciali': 'assets/brand/fk/pizza.png',
      'senza-glutine': 'assets/brand/fk/pasta.png',
      hamburger: 'assets/brand/fk/burger.png',
      fritti: 'assets/brand/fk/french-fry.png',
      bevande: 'assets/brand/fk/pasta.png',
      dolci: 'assets/brand/fk/burger.png',
      contorni: 'assets/brand/fk/french-fry.png',
      'bordo-ripieno': 'assets/brand/fk/pizza.png',
      box: 'assets/brand/fk/burger.png',
      combo: 'assets/brand/fk/french-fry.png',
    };
    if (map[cat.slug]) {
      return map[cat.slug];
    }
    const cycle = [
      'assets/brand/fk/pizza.png',
      'assets/brand/fk/pasta.png',
      'assets/brand/fk/burger.png',
      'assets/brand/fk/french-fry.png',
    ];
    return cycle[index % cycle.length];
  }

  scrollCategories(direction: number): void {
    const next = this.catDotIndex + direction;
    const max = this.categoryDots.length - 1;
    if (next < 0) {
      this.goCategoryPage(max);
      return;
    }
    if (next > max) {
      this.goCategoryPage(0);
      return;
    }
    this.goCategoryPage(next);
  }
}
