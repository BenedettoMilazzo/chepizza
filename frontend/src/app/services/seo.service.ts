import { Injectable, Renderer2, RendererFactory2, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
import { RestaurantSettingsService } from './restaurant-settings.service';
import { brandingSlotUrl, resolveMediaUrl } from '../utils/media-url';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);
  private readonly settings = inject(RestaurantSettingsService);
  private readonly renderer: Renderer2;
  private applied = false;
  private jsonLdEl: HTMLScriptElement | null = null;

  constructor(rendererFactory: RendererFactory2) {
    this.renderer = rendererFactory.createRenderer(null, null);
  }

  /** Load restaurant settings and apply default site-wide SEO + favicon. */
  applyFromSettings(): void {
    this.settings.get().subscribe({
      next: (payload) => {
        const s = (payload.settings || {}) as Record<string, unknown>;
        const seo = (s['seo'] || {}) as Record<string, string>;
        const branding = (s['branding'] || {}) as Record<string, { url?: string; path?: string }>;
        const restaurant = (s['restaurant'] || {}) as Record<string, string>;
        const google = (s['google'] || {}) as Record<string, string>;
        this.applySeo(seo, restaurant, google);
        this.applyFavicon(branding);
        this.applied = true;
      },
      error: () => {
        /* keep index.html defaults */
      },
    });
  }

  applySeo(
    seo: Record<string, string>,
    restaurant: Record<string, string> = {},
    google: Record<string, string> = {}
  ): void {
    const siteName = (seo['og_site_name'] || restaurant['name'] || 'Che Pizza!').trim();
    const pageTitle =
      (seo['title'] || '').trim() || `${siteName} — Asporto e delivery a Catania`;
    const description =
      (seo['description'] || '').trim() ||
      'Che Pizza! Catania — pizze, hamburger, senza glutine e bordo ripieno. Ordina online per asporto o delivery.';
    const keywords = (seo['keywords'] || '').trim();
    const author = (seo['author'] || siteName).trim();
    const robots = (seo['robots'] || 'index,follow').trim();
    const canonical = (seo['canonical'] || '').trim();
    const themeColor = (seo['theme_color'] || '#E30613').trim();
    const geoRegion = (seo['geo_region'] || '').trim();
    const geoPlacename = (seo['geo_placename'] || '').trim();

    const ogTitle = (seo['og_title'] || pageTitle).trim();
    const ogDescription = (seo['og_description'] || description).trim();
    const ogType = (seo['og_type'] || 'restaurant.restaurant').trim();
    const ogLocale = (seo['og_locale'] || 'it_IT').trim();
    const ogUrl = (seo['og_url'] || canonical || this.document.location?.origin || '').trim();
    const ogImage = resolveMediaUrl(seo['og_image'] || '');
    const ogImageAlt = (seo['og_image_alt'] || siteName).trim();

    const twCard = (seo['twitter_card'] || 'summary_large_image').trim();
    const twSite = (seo['twitter_site'] || '').trim();
    const twCreator = (seo['twitter_creator'] || '').trim();
    const twTitle = (seo['twitter_title'] || ogTitle).trim();
    const twDescription = (seo['twitter_description'] || ogDescription).trim();
    const twImage = resolveMediaUrl(seo['twitter_image'] || seo['og_image'] || '');

    this.title.setTitle(pageTitle);
    this.setName('description', description);
    this.setName('author', author);
    this.setName('robots', robots);
    this.setName('theme-color', themeColor);
    if (keywords) {
      this.setName('keywords', keywords);
    }
    if (geoRegion) {
      this.setName('geo.region', geoRegion);
    }
    if (geoPlacename) {
      this.setName('geo.placename', geoPlacename);
    }

    this.setProperty('og:title', ogTitle);
    this.setProperty('og:description', ogDescription);
    this.setProperty('og:type', ogType);
    this.setProperty('og:site_name', siteName);
    this.setProperty('og:locale', ogLocale);
    if (ogUrl) {
      this.setProperty('og:url', ogUrl);
    }
    if (ogImage) {
      this.setProperty('og:image', ogImage);
      this.setProperty('og:image:alt', ogImageAlt);
    }

    this.setName('twitter:card', twCard);
    if (twSite) {
      this.setName('twitter:site', twSite);
    }
    if (twCreator) {
      this.setName('twitter:creator', twCreator);
    }
    this.setName('twitter:title', twTitle);
    this.setName('twitter:description', twDescription);
    if (twImage) {
      this.setName('twitter:image', twImage);
    }

    const gsc = (
      seo['google_site_verification'] ||
      google['search_console_verification'] ||
      ''
    ).trim();
    if (gsc) {
      this.setName('google-site-verification', gsc.replace(/^google-site-verification=/i, ''));
    }
    const bing = (seo['bing_verification'] || '').trim();
    if (bing) {
      this.setName('msvalidate.01', bing);
    }
    const yandex = (seo['yandex_verification'] || '').trim();
    if (yandex) {
      this.setName('yandex-verification', yandex);
    }
    const pinterest = (seo['pinterest_verification'] || '').trim();
    if (pinterest) {
      this.setName('p:domain_verify', pinterest);
    }

    this.setCanonical(canonical || ogUrl);
    this.setSitemapLink((seo['sitemap_url'] || '').trim());
    this.setJsonLd((seo['jsonld'] || '').trim());
  }

  applyFavicon(branding: Record<string, { url?: string; path?: string }>): void {
    const href =
      brandingSlotUrl(branding, 'favicon') ||
      brandingSlotUrl(branding, 'fallback') ||
      'assets/brand/logo-black.png';
    this.upsertLink('icon', href, 'image/png');
    this.upsertLink('apple-touch-icon', brandingSlotUrl(branding, 'navbar') || href);
  }

  get hasApplied(): boolean {
    return this.applied;
  }

  private setName(name: string, content: string): void {
    if (!content) {
      return;
    }
    this.meta.updateTag({ name, content });
  }

  private setProperty(property: string, content: string): void {
    if (!content) {
      return;
    }
    this.meta.updateTag({ property, content });
  }

  private setCanonical(href: string): void {
    if (!href) {
      return;
    }
    this.upsertLink('canonical', href);
  }

  private setSitemapLink(href: string): void {
    if (!href) {
      return;
    }
    let el = this.document.head.querySelector('link[rel="sitemap"]') as HTMLLinkElement | null;
    if (!el) {
      el = this.renderer.createElement('link');
      this.renderer.setAttribute(el, 'rel', 'sitemap');
      this.renderer.setAttribute(el, 'type', 'application/xml');
      this.renderer.appendChild(this.document.head, el);
    }
    this.renderer.setAttribute(el, 'href', href);
  }

  private upsertLink(rel: string, href: string, type?: string): void {
    if (!href) {
      return;
    }
    let el = this.document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
    if (!el) {
      el = this.renderer.createElement('link');
      this.renderer.setAttribute(el, 'rel', rel);
      this.renderer.appendChild(this.document.head, el);
    }
    this.renderer.setAttribute(el, 'href', href);
    if (type) {
      this.renderer.setAttribute(el, 'type', type);
    }
  }

  private setJsonLd(raw: string): void {
    if (this.jsonLdEl?.parentNode) {
      this.jsonLdEl.parentNode.removeChild(this.jsonLdEl);
      this.jsonLdEl = null;
    }
    if (!raw) {
      return;
    }
    try {
      JSON.parse(raw);
    } catch {
      return;
    }
    const el = this.renderer.createElement('script') as HTMLScriptElement;
    this.renderer.setAttribute(el, 'type', 'application/ld+json');
    el.text = raw;
    this.renderer.appendChild(this.document.head, el);
    this.jsonLdEl = el;
  }
}
