import { Component, OnInit } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  DEFAULT_FOOTER_COLUMN_ORDER,
  FooterColumnId,
  HomeChromeContactRow,
  HomeChromeFooter,
  HomeChromeLink,
  OpeningHour,
  RestaurantInfo,
} from '../../models';
import { RestaurantSettingsService } from '../../services/restaurant-settings.service';
import { BrandingMap, brandingSlotHeight, brandingSlotUrl, resolveMediaUrl } from '../../utils/media-url';
import { formatOpeningHoursWeek } from '../../utils/opening-hours';

const DEFAULT_COPYRIGHT_HTML =
  '© Copyright {year} <a href="/">Che Pizza!</a>. Tutti i diritti riservati.';

const DEFAULT_QUICK: HomeChromeLink[] = [
  { label: 'Menu', path: '/menu', enabled: true },
  { label: 'Prenota', path: '/prenota', enabled: true },
  { label: 'Chi siamo', path: '/chi-siamo', enabled: true },
  { label: 'Offerte', path: '/offerte', enabled: true },
  { label: 'Delivery', path: '/delivery', enabled: true },
  { label: 'Contatti', path: '/contatti', enabled: true },
  { label: 'Privacy', path: '/privacy', enabled: true },
  { label: 'Termini', path: '/termini-e-condizioni', enabled: true },
];

const DEFAULT_ACCOUNT: HomeChromeLink[] = [
  { label: 'Accedi', path: '/login', enabled: true },
  { label: 'Registrati', path: '/registrazione', enabled: true },
  { label: 'Il mio profilo', path: '/account', enabled: true },
  { label: 'Preferiti', path: '/account/preferiti', enabled: true },
  { label: 'Carrello', path: '/carrello', enabled: true },
  { label: 'FAQ', path: '/faq', enabled: true },
];

@Component({
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.scss'],
})
export class FooterComponent implements OnInit {
  restaurant: RestaurantInfo | null = null;
  year = new Date().getFullYear();
  aboutText = 'Passione, professionalità e cortesia. Asporto e delivery a Catania.';
  collaborateText = 'Vuoi ordinare o collaborare?';
  columnOrder: FooterColumnId[] = [...DEFAULT_FOOTER_COLUMN_ORDER];
  showQuickLinks = true;
  showAccount = true;
  showContacts = true;
  showOrder = true;
  showSocial = true;
  showPaymentCards = true;
  paymentCardsImage = '/media/brand/fk/card.png';
  paymentCardsImageHeight = 65;
  copyrightHtmlRaw = DEFAULT_COPYRIGHT_HTML;
  copyrightExtra = '';
  copyrightHtml: SafeHtml | null = null;
  quickLinksTitle = 'Quick Links';
  accountTitle = 'Il mio account';
  addressTitle = 'Indirizzo:';
  orderTitle = 'Ordina online';
  hoursTitle = 'Orari:';
  hoursLinesList: string[] = [];
  /** Custom contact rows; when non-empty, replace address/hours fallback. */
  contactRows: HomeChromeContactRow[] = [];
  orderSubtitle = 'Dal menu o da WhatsApp';
  supportTitle = 'Centro assistenza 24/7';
  supportPhone = '+39 342 551 9833';
  facebookUrl = 'https://www.facebook.com/chepizzact';
  instagramUrl = 'https://www.instagram.com/chepizzact/';
  whatsappUrl = 'https://wa.me/393425519833';
  phoneUrl = 'tel:+393425519833';
  showAppDownload = true;
  playStoreUrl = 'https://play.google.com/store/apps/details?id=it.webapp.chepizza&hl=it';
  appleStoreUrl = 'https://apps.apple.com/it/app/che-pizza-catania/id6756180036';
  appDownloadLabel = "Scarica l'app";
  quickLinks: HomeChromeLink[] = [...DEFAULT_QUICK];
  accountLinks: HomeChromeLink[] = [...DEFAULT_ACCOUNT];
  logoUrl = '';
  logoReady = false;
  logoHeight = 48;

  private static readonly LOGO_CACHE_KEY = 'che_pizza_footer_logo';
  private static readonly LOGO_H_CACHE_KEY = 'che_pizza_footer_logo_h';

  constructor(
    private readonly settingsService: RestaurantSettingsService,
    private readonly sanitizer: DomSanitizer
  ) {
    try {
      const cached = localStorage.getItem(FooterComponent.LOGO_CACHE_KEY);
      if (cached) {
        this.logoUrl = cached;
        this.logoReady = true;
        const h = Number(localStorage.getItem(FooterComponent.LOGO_H_CACHE_KEY));
        if (h >= 24 && h <= 140) {
          this.logoHeight = h;
        }
      }
    } catch {
      /* ignore */
    }
  }

  get logoStyles(): Record<string, string> {
    const h = this.logoHeight;
    return {
      height: `${h}px`,
      width: 'auto',
      maxWidth: `${Math.round(h * 3.2)}px`,
    };
  }

  get paymentCardsStyles(): Record<string, string> {
    const h = this.paymentCardsImageHeight;
    return {
      height: `${h}px`,
      maxHeight: `${h}px`,
      width: 'auto',
      objectFit: 'contain',
    };
  }

  ngOnInit(): void {
    this.settingsService.get().subscribe({
      next: (payload) => {
        this.restaurant = payload.settings.restaurant ?? null;
        this.hoursLinesList = formatOpeningHoursWeek(payload.opening_hours as OpeningHour[]);

        const settings = payload.settings as Record<string, unknown>;
        const branding = (settings['branding'] || {}) as BrandingMap;
        this.logoUrl =
          brandingSlotUrl(branding, 'footer') ||
          brandingSlotUrl(branding, 'navbar') ||
          brandingSlotUrl(branding, 'fallback') ||
          '';
        this.logoHeight = brandingSlotHeight(branding, 'footer', ['navbar', 'fallback']);
        this.logoReady = true;
        try {
          if (this.logoUrl) {
            localStorage.setItem(FooterComponent.LOGO_CACHE_KEY, this.logoUrl);
            localStorage.setItem(FooterComponent.LOGO_H_CACHE_KEY, String(this.logoHeight));
          } else {
            localStorage.removeItem(FooterComponent.LOGO_CACHE_KEY);
            localStorage.removeItem(FooterComponent.LOGO_H_CACHE_KEY);
          }
        } catch {
          /* ignore */
        }
        const home = settings['home_template'] as
          | { chrome?: { footer?: HomeChromeFooter } }
          | undefined;
        const footer = home?.chrome?.footer;
        if (footer?.about_text) {
          this.aboutText = footer.about_text;
        } else if (this.restaurant?.tagline) {
          this.aboutText = `${this.restaurant.tagline} Asporto e delivery a Catania.`;
        }
        if (footer?.collaborate_text) {
          this.collaborateText = footer.collaborate_text;
        }
        if (footer?.column_order?.length) {
          this.columnOrder = this.normalizeOrder(footer.column_order);
        }
        if (typeof footer?.show_quick_links === 'boolean') {
          this.showQuickLinks = footer.show_quick_links;
        }
        if (typeof footer?.show_account === 'boolean') {
          this.showAccount = footer.show_account;
        }
        const contactsVisible =
          typeof footer?.show_contacts === 'boolean'
            ? footer.show_contacts
            : typeof footer?.show_address === 'boolean'
              ? footer.show_address
              : true;
        this.showContacts = contactsVisible;
        if (typeof footer?.show_order === 'boolean') {
          this.showOrder = footer.show_order;
        }
        if (typeof footer?.show_social === 'boolean') {
          this.showSocial = footer.show_social;
        }
        if (typeof footer?.show_payment_cards === 'boolean') {
          this.showPaymentCards = footer.show_payment_cards;
        }
        if (footer?.payment_cards_image?.trim()) {
          this.paymentCardsImage =
            resolveMediaUrl(footer.payment_cards_image) || footer.payment_cards_image;
        }
        if (footer?.payment_cards_image_height != null) {
          const h = Number(footer.payment_cards_image_height);
          if (Number.isFinite(h)) {
            this.paymentCardsImageHeight = Math.max(24, Math.min(140, Math.round(h)));
          }
        }
        if (footer?.copyright_html?.trim()) {
          this.copyrightHtmlRaw = footer.copyright_html.trim();
        }
        if (footer?.copyright_extra) {
          this.copyrightExtra = footer.copyright_extra;
        }
        this.refreshCopyrightHtml();
        if (footer?.quick_links_title) {
          this.quickLinksTitle = footer.quick_links_title;
        }
        if (footer?.account_title) {
          this.accountTitle = footer.account_title;
        }
        if (footer?.address_title) {
          this.addressTitle = footer.address_title;
        }
        if (footer?.order_title) {
          this.orderTitle = footer.order_title;
        }
        if (footer?.hours_title) {
          this.hoursTitle = footer.hours_title;
        }
        const contactRowsRaw = footer?.contact_rows;
        if (Array.isArray(contactRowsRaw)) {
          this.contactRows = contactRowsRaw
            .filter((row) => row && row.enabled !== false && String(row.label || row.value || '').trim())
            .map((row) => ({
              label: String(row.label || '').trim(),
              value: String(row.value || '').trim(),
              href: String(row.href || '').trim(),
              enabled: true,
            }));
        } else {
          this.contactRows = [];
        }
        if (footer?.order_subtitle) {
          this.orderSubtitle = footer.order_subtitle;
        }
        if (footer?.support_title) {
          this.supportTitle = footer.support_title;
        }
        if (footer?.support_phone) {
          this.supportPhone = footer.support_phone;
        }
        if (footer?.facebook_url) {
          this.facebookUrl = footer.facebook_url;
        }
        if (footer?.instagram_url) {
          this.instagramUrl = footer.instagram_url;
        }
        if (footer?.whatsapp_url) {
          this.whatsappUrl = footer.whatsapp_url;
        }
        if (footer?.phone_url) {
          this.phoneUrl = footer.phone_url;
        }
        if (typeof footer?.show_app_download === 'boolean') {
          this.showAppDownload = footer.show_app_download;
        }
        if (footer?.play_store_url) {
          this.playStoreUrl = footer.play_store_url;
        }
        if (footer?.apple_store_url) {
          this.appleStoreUrl = footer.apple_store_url;
        }
        if (footer?.app_download_label) {
          this.appDownloadLabel = footer.app_download_label;
        }
        if (footer?.quick_links?.length) {
          this.quickLinks = footer.quick_links.filter((l) => l.enabled !== false);
        }
        if (footer?.account_links?.length) {
          this.accountLinks = footer.account_links.filter((l) => l.enabled !== false);
        }
      },
      error: () => {
        this.restaurant = null;
        this.refreshCopyrightHtml();
      },
    });
  }

  private refreshCopyrightHtml(): void {
    let raw = (this.copyrightHtmlRaw || '').trim();
    if (!raw) {
      raw = DEFAULT_COPYRIGHT_HTML;
      if (this.copyrightExtra.trim()) {
        raw += ' ' + this.escapeHtml(this.copyrightExtra.trim());
      }
    } else if (this.copyrightExtra.trim() && !raw.includes(this.copyrightExtra.trim())) {
      // Keep legacy extra only when using default-like content without the extra already in HTML.
    }

    const addr = this.restaurant?.address;
    const addressLine = [addr?.street, addr?.postal_code, addr?.city, addr?.province]
      .filter(Boolean)
      .join(', ');

    const map: Record<string, string> = {
      year: String(this.year),
      name: this.escapeHtml(this.restaurant?.name || 'Che Pizza!'),
      legal_name: this.escapeHtml(this.restaurant?.legal_name || this.restaurant?.name || 'Che Pizza!'),
      vat: this.escapeHtml(this.restaurant?.vat_number || ''),
      vat_number: this.escapeHtml(this.restaurant?.vat_number || ''),
      ateco: this.escapeHtml(this.restaurant?.ateco_code || ''),
      ateco_code: this.escapeHtml(this.restaurant?.ateco_code || ''),
      phone: this.escapeHtml(this.restaurant?.phone || ''),
      email: this.escapeHtml(this.restaurant?.email || ''),
      address: this.escapeHtml(addressLine),
      city: this.escapeHtml(addr?.city || ''),
      street: this.escapeHtml(addr?.street || ''),
    };

    const html = raw.replace(/\{([a-z_]+)\}/gi, (_m, key: string) => {
      const k = String(key || '').toLowerCase();
      return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : `{${key}}`;
    });

    this.copyrightHtml = this.sanitizer.bypassSecurityTrustHtml(html);
  }

  private escapeHtml(value: string): string {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  get supportPhoneHref(): string {
    return 'tel:' + this.supportPhone.replace(/\s+/g, '');
  }

  contactLines(value: string): string[] {
    const lines = String(value || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.length ? lines : [''];
  }

  isExternalHref(href: string): boolean {
    return /^https?:\/\//i.test(String(href || '').trim());
  }

  isColumnVisible(id: FooterColumnId): boolean {
    switch (id) {
      case 'brand':
        return true;
      case 'quick_links':
        return this.showQuickLinks;
      case 'account':
        return this.showAccount;
      case 'contacts':
        return this.showContacts;
      case 'order':
        return this.showOrder;
      case 'app':
        return this.showAppDownload && !!(this.playStoreUrl || this.appleStoreUrl);
      default:
        return false;
    }
  }

  columnClass(id: FooterColumnId): string {
    switch (id) {
      case 'brand':
        return 'col-xl-3 col-lg-3 col-md-6 col-sm-6';
      case 'quick_links':
        return 'col-xl-2 col-lg-3 col-md-3 col-sm-6 ps-lg-5';
      case 'account':
        return 'col-xl-2 col-lg-3 col-md-3 col-sm-6 ps-lg-4';
      case 'contacts':
        return 'col-xl-2 col-lg-3 col-md-6 col-sm-6';
      case 'order':
        return 'col-xl-3 col-lg-4 col-md-6 col-sm-6 ps-xl-5';
      case 'app':
        return 'col-xl-3 col-lg-4 col-md-6 col-sm-6 footer-app-col' + (this.showOrder ? '' : ' ps-xl-5');
      default:
        return 'col-md-6';
    }
  }

  private normalizeOrder(order: FooterColumnId[]): FooterColumnId[] {
    const allowed = new Set<string>(DEFAULT_FOOTER_COLUMN_ORDER);
    const cleaned = order
      .map((id) => (String(id) === 'address' ? 'contacts' : id))
      .filter((id): id is FooterColumnId => allowed.has(id));
    for (const id of DEFAULT_FOOTER_COLUMN_ORDER) {
      if (!cleaned.includes(id)) {
        cleaned.push(id);
      }
    }
    return cleaned;
  }
}
