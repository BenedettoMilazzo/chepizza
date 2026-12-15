import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { CartService } from '../../services/cart.service';
import { LanguageService, AppLang } from '../../services/language.service';
import { RestaurantSettingsService } from '../../services/restaurant-settings.service';
import { WishlistService } from '../../services/wishlist.service';
import { HomeChromeLink, HomeChromeNavbar, RestaurantInfo, User } from '../../models';
import { BrandingMap, brandingSlotHeight, brandingSlotUrl } from '../../utils/media-url';

const DEFAULT_LINKS: HomeChromeLink[] = [
  { label: 'Home', path: '/', enabled: true },
  { label: 'Menu', path: '/menu', enabled: true },
  { label: 'Prenota', path: '/prenota', enabled: true },
  { label: 'Delivery', path: '/delivery', enabled: true },
  { label: 'Offerte', path: '/offerte', enabled: true },
  { label: 'Chi siamo', path: '/chi-siamo', enabled: true },
  { label: 'Contatti', path: '/contatti', enabled: true },
];

const PATH_I18N: Record<string, string> = {
  '/': 'nav.home',
  '/menu': 'nav.menu',
  '/prenota': 'nav.book',
  '/offerte': 'nav.offers',
  '/delivery': 'nav.delivery',
  '/chi-siamo': 'nav.about',
  '/contatti': 'nav.contacts',
};

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
})
export class HeaderComponent implements OnInit, OnDestroy {
  cartCount = 0;
  wishlistCount = 0;
  user: User | null = null;
  restaurant: RestaurantInfo | null = null;
  menuOpen = false;
  searchOpen = false;
  userMenuOpen = false;
  searchQuery = '';
  ctaLabel = 'Ordina ora';
  ctaLink = '/menu';
  phoneSubtitle = 'Consegna in 25 minuti!';
  searchPlaceholder = 'Cerca pizza, burger...';
  loginLabel = 'Accedi';
  registerLabel = 'Registrati';
  wishlistLabel = 'Preferiti';
  cartLabel = 'Carrello';
  logoutLabel = 'Esci';
  showSearch = true;
  showPhone = true;
  showCart = true;
  showCta = true;
  navLinks: HomeChromeLink[] = [...DEFAULT_LINKS];
  private rawNavLinks: HomeChromeLink[] = [...DEFAULT_LINKS];
  private rawCtaLabel = 'Ordina ora';
  private rawSearchPlaceholder = 'Cerca pizza, burger...';
  private rawPhoneSubtitle = 'Consegna in 25 minuti!';
  /** Custom navbar logo from Impostazioni → Branding (cached; no SVG flash). */
  logoUrl = '';
  /** True after settings resolve (or cache hit). Avoids fallback mark flash. */
  logoReady = false;
  /** Logo height in px from branding settings. */
  logoHeight = 72;
  lang: AppLang = 'it';

  private static readonly LOGO_CACHE_KEY = 'che_pizza_navbar_logo';
  private static readonly LOGO_H_CACHE_KEY = 'che_pizza_navbar_logo_h';
  private subs = new Subscription();

  constructor(
    private readonly cart: CartService,
    private readonly wishlist: WishlistService,
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly settingsService: RestaurantSettingsService,
    private readonly i18n: LanguageService
  ) {
    this.lang = this.i18n.lang;
    try {
      const cached = localStorage.getItem(HeaderComponent.LOGO_CACHE_KEY);
      if (cached) {
        this.logoUrl = cached;
        this.logoReady = true;
        const h = Number(localStorage.getItem(HeaderComponent.LOGO_H_CACHE_KEY));
        if (h >= 24 && h <= 140) {
          this.logoHeight = h;
        }
      }
    } catch {
      /* ignore */
    }
  }

  ngOnInit(): void {
    this.subs.add(this.cart.itemCount$.subscribe((n) => (this.cartCount = n)));
    this.subs.add(this.wishlist.itemCount$.subscribe((n) => (this.wishlistCount = n)));
    this.subs.add(this.auth.currentUser$.subscribe((u) => (this.user = u)));
    this.subs.add(
      this.i18n.lang$.subscribe((lang) => {
        this.lang = lang;
        void this.applyI18n();
      })
    );
    this.subs.add(
      this.settingsService.get().subscribe({
        next: (payload) => {
          this.restaurant = payload.settings.restaurant ?? null;
          const settings = payload.settings as Record<string, unknown>;
          const branding = (settings['branding'] || {}) as BrandingMap;
          this.logoUrl =
            brandingSlotUrl(branding, 'navbar') ||
            brandingSlotUrl(branding, 'fallback') ||
            '';
          this.logoHeight = brandingSlotHeight(branding, 'navbar', ['fallback']);
          this.logoReady = true;
          try {
            if (this.logoUrl) {
              localStorage.setItem(HeaderComponent.LOGO_CACHE_KEY, this.logoUrl);
              localStorage.setItem(HeaderComponent.LOGO_H_CACHE_KEY, String(this.logoHeight));
            } else {
              localStorage.removeItem(HeaderComponent.LOGO_CACHE_KEY);
              localStorage.removeItem(HeaderComponent.LOGO_H_CACHE_KEY);
            }
          } catch {
            /* ignore */
          }
          const home = settings['home_template'] as
            | { chrome?: { navbar?: HomeChromeNavbar } }
            | undefined;
          const nav = home?.chrome?.navbar;
          if (!nav) {
            void this.applyI18n();
            return;
          }
          if (nav.cta_label) {
            this.rawCtaLabel = nav.cta_label;
            this.ctaLabel = nav.cta_label;
          }
          if (nav.cta_link) {
            this.ctaLink = nav.cta_link;
          }
          if (nav.phone_subtitle) {
            this.rawPhoneSubtitle = nav.phone_subtitle;
            this.phoneSubtitle = nav.phone_subtitle;
          }
          if (nav.search_placeholder) {
            this.rawSearchPlaceholder = nav.search_placeholder;
            this.searchPlaceholder = nav.search_placeholder;
          }
          if (typeof nav.show_search === 'boolean') {
            this.showSearch = nav.show_search;
          }
          if (typeof nav.show_phone === 'boolean') {
            this.showPhone = nav.show_phone;
          }
          if (typeof nav.show_cart === 'boolean') {
            this.showCart = nav.show_cart;
          }
          if (typeof nav.show_cta === 'boolean') {
            this.showCta = nav.show_cta;
          }
          if (nav.links?.length) {
            this.rawNavLinks = nav.links.filter((l) => l.enabled !== false && l.path && l.label);
          }
          void this.applyI18n();
        },
      })
    );
  }

  setLang(lang: AppLang): void {
    void this.i18n.setLang(lang);
  }

  private async applyI18n(): Promise<void> {
    const links = this.rawNavLinks.length ? this.rawNavLinks : DEFAULT_LINKS;
    this.loginLabel = this.i18n.t('nav.login');
    this.registerLabel = this.i18n.t('nav.register');
    this.wishlistLabel = this.i18n.t('nav.wishlist');
    this.cartLabel = this.i18n.t('nav.cart');
    this.logoutLabel = this.i18n.t('nav.logout');
    if (this.lang === 'it') {
      this.navLinks = links.map((l) => ({ ...l }));
      this.ctaLabel = this.rawCtaLabel || this.i18n.t('nav.order_now');
      this.searchPlaceholder = this.rawSearchPlaceholder || this.i18n.t('nav.search');
      this.phoneSubtitle = this.rawPhoneSubtitle;
      return;
    }
    this.navLinks = links.map((l) => {
      const key = PATH_I18N[l.path];
      return {
        ...l,
        label: key ? this.i18n.t(key, l.label) : l.label,
      };
    });
    this.ctaLabel = this.i18n.t('nav.order_now', this.rawCtaLabel);
    this.searchPlaceholder = this.i18n.t('nav.search', this.rawSearchPlaceholder);
    this.phoneSubtitle = this.rawPhoneSubtitle;

    const customLabels = this.navLinks
      .filter((l) => !PATH_I18N[l.path])
      .map((l) => l.label);
    const phoneExtra = this.rawPhoneSubtitle?.trim() ? [this.rawPhoneSubtitle] : [];
    const batch = [...customLabels, ...phoneExtra];
    if (!batch.length) {
      return;
    }
    const translated = await this.i18n.translateTextsAsync(batch);
    let i = 0;
    this.navLinks = this.navLinks.map((l) => {
      if (PATH_I18N[l.path]) {
        return l;
      }
      return { ...l, label: translated[i++] || l.label };
    });
    if (phoneExtra.length) {
      this.phoneSubtitle = translated[i++] || this.rawPhoneSubtitle;
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get phoneHref(): string {
    const phone = this.restaurant?.phone || '+393425519833';
    return 'tel:' + phone.replace(/\s+/g, '');
  }

  get phoneDisplay(): string {
    return this.restaurant?.phone || '+39 342 551 9833';
  }

  get displayName(): string {
    if (!this.user) {
      return '';
    }
    const parts = [this.user.first_name, this.user.last_name].filter(Boolean);
    if (parts.length) {
      return parts.join(' ');
    }
    return this.user.name || this.user.email;
  }

  get initials(): string {
    const name = this.displayName.trim();
    if (!name) {
      return '?';
    }
    const bits = name.split(/\s+/).filter(Boolean);
    if (bits.length === 1) {
      return bits[0].slice(0, 2).toUpperCase();
    }
    return (bits[0][0] + bits[bits.length - 1][0]).toUpperCase();
  }

  get isPanelUser(): boolean {
    return this.auth.isPanelUser(this.user);
  }

  get accountMenuLabel(): string {
    return this.isPanelUser ? this.i18n.t('nav.panel') : this.i18n.t('nav.account');
  }

  get accountMenuLink(): string {
    return this.isPanelUser ? '/admin/dashboard' : '/account';
  }

  get accountMenuIcon(): string {
    return this.isPanelUser ? 'bi-speedometer2' : 'bi-person';
  }

  get logoStyles(): Record<string, string> {
    const h = this.logoHeight;
    if (this.logoUrl) {
      return {
        height: `${h}px`,
        width: 'auto',
        maxWidth: `${Math.round(h * 3.2)}px`,
      };
    }
    return {
      height: `${h}px`,
      width: `${h}px`,
    };
  }

  isHomeLink(path: string): boolean {
    return path === '/' || path === '';
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen) {
      this.searchOpen = false;
      this.userMenuOpen = false;
    }
  }

  closeMenu(): void {
    this.menuOpen = false;
    this.userMenuOpen = false;
  }

  toggleSearch(): void {
    this.searchOpen = !this.searchOpen;
    if (this.searchOpen) {
      this.menuOpen = false;
      this.userMenuOpen = false;
    }
  }

  toggleUserMenu(event?: Event): void {
    event?.stopPropagation();
    this.userMenuOpen = !this.userMenuOpen;
    if (this.userMenuOpen) {
      this.searchOpen = false;
    }
  }

  @HostListener('document:click')
  onDocClick(): void {
    this.userMenuOpen = false;
  }

  goSearch(event: Event): void {
    event.preventDefault();
    const q = this.searchQuery.trim();
    this.searchOpen = false;
    this.router.navigate(['/menu'], { queryParams: q ? { search: q } : {} });
  }

  logout(): void {
    this.userMenuOpen = false;
    this.closeMenu();
    this.auth.logout().subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: () => this.router.navigateByUrl('/'),
    });
  }
}
