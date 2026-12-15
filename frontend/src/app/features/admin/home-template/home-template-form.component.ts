import { Component, OnInit } from '@angular/core';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import {
  DEFAULT_FOOTER_COLUMN_ORDER,
  FooterColumnId,
  HomeChrome,
  HomeChromeContactRow,
  HomeChromeLink,
  HomeNewsletterConfig,
  HomeSection,
  HomeTemplate,
  OpeningHour,
  RestaurantInfo,
} from '../../../models';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { RestaurantSettingsService } from '../../../services/restaurant-settings.service';
import { formatOpeningHoursWeek } from '../../../utils/opening-hours';
import { resolveMediaUrl } from '../../../utils/media-url';
import { extractErrorMessage } from '../admin-utils';

const DEFAULT_NAV_LINKS: HomeChromeLink[] = [
  { label: 'Home', path: '/', enabled: true },
  { label: 'Menu', path: '/menu', enabled: true },
  { label: 'Prenota', path: '/prenota', enabled: true },
  { label: 'Offerte', path: '/offerte', enabled: true },
  { label: 'Delivery', path: '/delivery', enabled: true },
  { label: 'Chi siamo', path: '/chi-siamo', enabled: true },
  { label: 'Contatti', path: '/contatti', enabled: true },
];

const DEFAULT_FOOTER_QUICK: HomeChromeLink[] = [
  { label: 'Menu', path: '/menu', enabled: true },
  { label: 'Prenota', path: '/prenota', enabled: true },
  { label: 'Chi siamo', path: '/chi-siamo', enabled: true },
  { label: 'Offerte', path: '/offerte', enabled: true },
  { label: 'Delivery', path: '/delivery', enabled: true },
  { label: 'Contatti', path: '/contatti', enabled: true },
  { label: 'Privacy', path: '/privacy', enabled: true },
  { label: 'Termini', path: '/termini-e-condizioni', enabled: true },
];

const DEFAULT_FOOTER_ACCOUNT: HomeChromeLink[] = [
  { label: 'Accedi', path: '/login', enabled: true },
  { label: 'Registrati', path: '/registrazione', enabled: true },
  { label: 'Il mio profilo', path: '/account', enabled: true },
  { label: 'Preferiti', path: '/account/preferiti', enabled: true },
  { label: 'Carrello', path: '/carrello', enabled: true },
  { label: 'FAQ', path: '/faq', enabled: true },
];

type HomeTab = 'chrome' | 'sections' | 'newsletter';

@Component({
  selector: 'app-admin-home-template-form',
  templateUrl: './home-template-form.component.html',
  styleUrls: ['./home-template-form.component.scss'],
})
export class HomeTemplateFormComponent implements OnInit {
  loading = true;
  saving = false;
  error: string | null = null;
  success: string | null = null;
  activeTab: HomeTab = 'chrome';
  editingSectionId: string | null = null;

  chrome: HomeChrome = {};
  sections: HomeSection[] = [];
  newsletter: HomeNewsletterConfig = {};
  version = 1;

  readonly tabs: Array<{ id: HomeTab; label: string; icon: string }> = [
    { id: 'chrome', label: 'Navbar & Footer', icon: 'bi-layout-text-window' },
    { id: 'sections', label: 'Sezioni home', icon: 'bi-grid-1x2' },
    { id: 'newsletter', label: 'Newsletter', icon: 'bi-envelope-paper' },
  ];

  readonly footerColumnMeta: Record<FooterColumnId, { label: string; visibilityKey: string }> = {
    brand: { label: 'Brand / About', visibilityKey: '' },
    quick_links: { label: 'Quick links', visibilityKey: 'show_quick_links' },
    account: { label: 'Account', visibilityKey: 'show_account' },
    contacts: { label: 'Contatti / Orari', visibilityKey: 'show_contacts' },
    order: { label: 'Ordina online', visibilityKey: 'show_order' },
    app: { label: 'Download app', visibilityKey: 'show_app_download' },
  };

  contactsEditorOpen = true;
  /** Snapshot from Impostazioni → Profilo for «Da profilo» helpers. */
  private profileRestaurant: RestaurantInfo | null = null;
  private profileHours: OpeningHour[] = [];

  constructor(
    private readonly admin: AdminService,
    private readonly publicSettings: RestaurantSettingsService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.load();
    this.publicSettings.get().subscribe({
      next: (payload) => {
        this.profileRestaurant = payload.settings?.restaurant ?? null;
        this.profileHours = (payload.opening_hours as OpeningHour[]) || [];
      },
      error: () => undefined,
    });
  }

  setTab(tab: HomeTab): void {
    this.activeTab = tab;
    this.success = null;
    if (tab !== 'sections') {
      this.editingSectionId = null;
    }
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.admin.getHomeTemplate().subscribe({
      next: (tpl) => {
        this.applyTemplate(tpl);
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare il template home.');
      },
    });
  }

  private applyTemplate(tpl: HomeTemplate): void {
    this.version = tpl.version || 1;
    const top = tpl.chrome?.topbar || {};
    const nav = tpl.chrome?.navbar || {};
    const foot = tpl.chrome?.footer || {};
    this.chrome = {
      topbar: {
        show: true,
        show_address: true,
        show_email: true,
        show_hours: true,
        show_social: true,
        show_follow: true,
        hours_label: 'Aperti ogni sera',
        follow_label: 'Follow Us',
        address_text: '',
        facebook_url: 'https://www.facebook.com/chepizzact',
        instagram_url: 'https://www.instagram.com/chepizzact/',
        whatsapp_url: 'https://wa.me/393425519833',
        phone_url: 'tel:+393425519833',
        ...top,
      },
      navbar: {
        cta_label: 'Ordina ora',
        cta_link: '/menu',
        phone_subtitle: 'Consegna in 25 minuti!',
        search_placeholder: 'Cerca pizza, burger...',
        show_search: true,
        show_phone: true,
        show_cart: true,
        show_cta: true,
        ...nav,
        links: this.cloneLinks(nav.links, DEFAULT_NAV_LINKS),
      },
      footer: {
        about_text: 'Passione, professionalità e cortesia. Asporto e delivery a Catania.',
        collaborate_text: 'Vuoi ordinare o collaborare?',
        show_quick_links: true,
        show_account: true,
        show_address: true,
        show_order: true,
        show_social: true,
        show_payment_cards: true,
        copyright_extra: '',
        quick_links_title: 'Quick Links',
        account_title: 'Il mio account',
        address_title: 'Indirizzo:',
        order_title: 'Ordina online',
        hours_title: 'Orari:',
        order_subtitle: 'Dal menu o da WhatsApp',
        support_title: 'Centro assistenza 24/7',
        support_phone: '+39 342 551 9833',
        facebook_url: 'https://www.facebook.com/chepizzact',
        instagram_url: 'https://www.instagram.com/chepizzact/',
        whatsapp_url: 'https://wa.me/393425519833',
        phone_url: 'tel:+393425519833',
        show_app_download: true,
        play_store_url: 'https://play.google.com/store/apps/details?id=it.webapp.chepizza&hl=it',
        apple_store_url: 'https://apps.apple.com/it/app/che-pizza-catania/id6756180036',
        app_download_label: "Scarica l'app",
        ...foot,
        copyright_html:
          (typeof foot.copyright_html === 'string' && foot.copyright_html.trim()) ||
          '© Copyright {year} <a href="/">Che Pizza!</a>. Tutti i diritti riservati. P.IVA {vat}',
        payment_cards_image_height:
          foot.payment_cards_image_height != null && Number.isFinite(Number(foot.payment_cards_image_height))
            ? Number(foot.payment_cards_image_height)
            : 65,
        column_order: this.normalizeColumnOrder(foot.column_order),
        show_contacts:
          typeof foot.show_contacts === 'boolean'
            ? foot.show_contacts
            : foot.show_address !== false,
        quick_links: this.cloneLinks(foot.quick_links, DEFAULT_FOOTER_QUICK),
        account_links: this.cloneLinks(foot.account_links, DEFAULT_FOOTER_ACCOUNT),
        contact_rows: this.cloneContactRows(foot.contact_rows),
      },
    };
    this.sections = (tpl.sections || []).map((s) => ({
      ...s,
      content: JSON.parse(JSON.stringify(s.content || {})),
    }));
    this.newsletter = {
      enabled: true,
      eyebrow: 'Newsletter',
      title: 'Resta aggiornato sulle offerte',
      subtitle: '',
      placeholder: 'La tua email',
      button_label: 'Iscriviti',
      privacy_text: 'Acconsento al trattamento dei dati per finalità di marketing.',
      success_message: 'Iscrizione completata!',
      ...(tpl.newsletter || {}),
    };
  }

  get editingSection(): HomeSection | null {
    if (!this.editingSectionId) {
      return null;
    }
    return this.sections.find((s) => s.id === this.editingSectionId) || null;
  }

  openSection(id: string): void {
    this.editingSectionId = id;
    this.activeTab = 'sections';
    this.success = null;
  }

  closeSectionEditor(): void {
    this.editingSectionId = null;
  }

  moveSection(index: number, dir: -1 | 1): void {
    const target = index + dir;
    if (target < 0 || target >= this.sections.length) {
      return;
    }
    const copy = [...this.sections];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    copy.forEach((s, i) => {
      s.sort = (i + 1) * 10;
    });
    this.sections = copy;
  }

  contentStr(section: HomeSection, key: string): string {
    const v = section.content?.[key];
    return typeof v === 'string' ? v : v == null ? '' : String(v);
  }

  setContentStr(section: HomeSection, key: string, value: string): void {
    if (!section.content) {
      section.content = {};
    }
    section.content[key] = value;
  }

  contentList(section: HomeSection, key: string): unknown[] {
    const v = section.content?.[key];
    return Array.isArray(v) ? v : [];
  }

  setContentList(section: HomeSection, key: string, value: unknown[]): void {
    if (!section.content) {
      section.content = {};
    }
    section.content[key] = value;
  }

  asRecord(item: unknown): Record<string, unknown> {
    return item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
  }

  strField(obj: Record<string, unknown>, key: string): string {
    const v = obj[key];
    return typeof v === 'string' ? v : v == null ? '' : String(v);
  }

  setStrField(obj: Record<string, unknown>, key: string, value: string): void {
    obj[key] = value;
  }

  /** Which hero slide cards are expanded in the editor. */
  heroSlideOpen: Record<number, boolean> = { 0: true };

  addHeroSlide(section: HomeSection): void {
    const slides = [...this.contentList(section, 'slides')];
    slides.push({
      eyebrow: 'Fast food',
      kicker: 'croccante, ogni morso un gusto',
      title_line1: 'Nuova',
      title_line2: 'slide',
      watermark: 'PIZZA',
      image: 'assets/brand/gallery-pizza.webp',
      alt: '',
      offer: '',
      link: '/menu',
      query_params: {},
    });
    this.setContentList(section, 'slides', slides);
    this.heroSlideOpen = { ...this.heroSlideOpen, [slides.length - 1]: true };
    this.notify.success(`Slide ${slides.length} aggiunta.`);
  }

  async removeHeroSlide(section: HomeSection, index: number): Promise<void> {
    const slides = [...this.contentList(section, 'slides')];
    if (!slides.length || index < 0 || index >= slides.length) {
      return;
    }
    const slide = this.asRecord(slides[index]);
    const label =
      [this.strField(slide, 'title_line1'), this.strField(slide, 'title_line2')].filter(Boolean).join(' ') ||
      `Slide ${index + 1}`;
    const ok = await this.notify.confirm({
      title: 'Rimuovere questa slide?',
      text: label,
      confirmText: 'Rimuovi',
      danger: true,
    });
    if (!ok) {
      return;
    }
    slides.splice(index, 1);
    this.setContentList(section, 'slides', slides);
    const nextOpen: Record<number, boolean> = {};
    slides.forEach((_, i) => {
      if (this.heroSlideOpen[i < index ? i : i + 1]) {
        nextOpen[i] = true;
      }
    });
    if (slides.length && !Object.keys(nextOpen).length) {
      nextOpen[Math.min(index, slides.length - 1)] = true;
    }
    this.heroSlideOpen = nextOpen;
    this.notify.success('Slide rimossa.');
  }

  dropHeroSlide(section: HomeSection, event: CdkDragDrop<unknown[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    const slides = [...this.contentList(section, 'slides')];
    moveItemInArray(slides, event.previousIndex, event.currentIndex);
    this.setContentList(section, 'slides', slides);
    this.heroSlideOpen = { [event.currentIndex]: true };
  }

  toggleHeroSlide(index: number): void {
    this.heroSlideOpen = { ...this.heroSlideOpen, [index]: !this.heroSlideOpen[index] };
  }

  isHeroSlideOpen(index: number): boolean {
    return !!this.heroSlideOpen[index];
  }

  slidePreviewUrl(slide: unknown): string {
    const raw = this.strField(this.asRecord(slide), 'image').trim();
    if (!raw) {
      return '';
    }
    return resolveMediaUrl(raw) || raw;
  }

  slideTitle(slide: unknown, index: number): string {
    const s = this.asRecord(slide);
    const t = [this.strField(s, 'title_line1'), this.strField(s, 'title_line2')].filter(Boolean).join(' ');
    return t || `Slide ${index + 1}`;
  }

  addFeature(section: HomeSection, key = 'features'): void {
    const list = [...this.contentList(section, key)];
    list.push({ icon: 'bi-award', title: 'Nuova feature', text: '' });
    this.setContentList(section, key, list);
  }

  removeFeature(section: HomeSection, index: number, key = 'features'): void {
    const list = [...this.contentList(section, key)];
    list.splice(index, 1);
    this.setContentList(section, key, list);
  }

  addReview(section: HomeSection): void {
    const items = [...this.contentList(section, 'items')];
    items.push({ name: 'Cliente', text: '', rating: 5 });
    this.setContentList(section, 'items', items);
  }

  removeReview(section: HomeSection, index: number): void {
    const items = [...this.contentList(section, 'items')];
    items.splice(index, 1);
    this.setContentList(section, 'items', items);
  }

  marqueeText(section: HomeSection): string {
    const items = this.contentList(section, 'items');
    return items.map((i) => String(i)).join(', ');
  }

  setMarqueeText(section: HomeSection, value: string): void {
    const items = value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    this.setContentList(section, 'items', items);
  }

  readonly paymentCardsHeightMin = 24;
  readonly paymentCardsHeightMax = 140;
  readonly paymentCardsHeightDefault = 65;
  readonly copyrightPlaceholder =
    '© Copyright {year} <a href="/">Che Pizza!</a>. Tutti i diritti riservati. P.IVA {vat}';
  readonly copyrightTokens: Array<{ token: string; label: string }> = [
    { token: '{year}', label: '{year}' },
    { token: '{vat}', label: '{vat}' },
    { token: '{ateco}', label: '{ateco}' },
    { token: '{legal_name}', label: '{legal_name}' },
    { token: '{name}', label: '{name}' },
    { token: '{phone}', label: '{phone}' },
    { token: '{email}', label: '{email}' },
    { token: '{address}', label: '{address}' },
  ];

  get paymentCardsPreview(): string {
    const raw = (this.chrome.footer?.payment_cards_image || '').trim();
    if (!raw) {
      return '/media/brand/fk/card.png';
    }
    return resolveMediaUrl(raw) || raw;
  }

  get paymentCardsHeight(): number {
    const raw = Number(this.chrome.footer?.payment_cards_image_height);
    if (!Number.isFinite(raw)) {
      return this.paymentCardsHeightDefault;
    }
    return Math.max(this.paymentCardsHeightMin, Math.min(this.paymentCardsHeightMax, Math.round(raw)));
  }

  set paymentCardsHeight(value: number) {
    if (!this.chrome.footer) {
      return;
    }
    const n = Number(value);
    if (!Number.isFinite(n)) {
      this.chrome.footer.payment_cards_image_height = this.paymentCardsHeightDefault;
      return;
    }
    this.chrome.footer.payment_cards_image_height = Math.max(
      this.paymentCardsHeightMin,
      Math.min(this.paymentCardsHeightMax, Math.round(n))
    );
  }

  get paymentCardsPreviewStyles(): Record<string, string> {
    const h = this.paymentCardsHeight;
    return {
      height: `${h}px`,
      maxHeight: `${h}px`,
      width: 'auto',
      objectFit: 'contain',
    };
  }

  onPaymentCardsUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.chrome.footer) {
      return;
    }
    const fd = new FormData();
    fd.append('image', file);
    fd.append('slot', 'footer_payment_cards');
    this.admin.uploadHomeTemplateImage(fd).subscribe({
      next: (res) => {
        this.chrome.footer!.payment_cards_image = res.url || res.path;
        this.success = 'Immagine metodi di pagamento caricata.';
        this.notify.success('Immagine metodi di pagamento caricata.');
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Upload non riuscito.');
        this.notify.error(this.error);
      },
    });
    input.value = '';
  }

  clearPaymentCardsImage(): void {
    if (!this.chrome.footer) {
      return;
    }
    this.chrome.footer.payment_cards_image = '';
    this.notify.info('Al salvataggio tornerà l’immagine predefinita.');
  }

  insertCopyrightToken(token: string): void {
    if (!this.chrome.footer) {
      return;
    }
    const current = this.chrome.footer.copyright_html || '';
    this.chrome.footer.copyright_html = current + token;
  }

  insertCreditLink(): void {
    this.insertCopyrightToken(
      ' · Sito realizzato da <a href="https://esempio.it" target="_blank" rel="noopener">Studio X</a>'
    );
  }

  onUpload(section: HomeSection, key: string, event: Event, slideIndex?: number): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    const fd = new FormData();
    fd.append('image', file);
    fd.append('slot', section.id);
    this.admin.uploadHomeTemplateImage(fd).subscribe({
      next: (res) => {
        if (typeof slideIndex === 'number') {
          const slides = this.contentList(section, 'slides').map((s) => ({ ...this.asRecord(s) }));
          if (slides[slideIndex]) {
            slides[slideIndex]['image'] = res.url;
            this.setContentList(section, 'slides', slides);
          }
        } else {
          this.setContentStr(section, key, res.url);
        }
        this.success = 'Immagine caricata.';
        this.notify.success('Immagine caricata.');
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Upload non riuscito.');
        this.notify.error(this.error);
      },
    });
    input.value = '';
  }

  save(): void {
    this.saving = true;
    this.error = null;
    this.success = null;
    // Normalize link enabled flags to real booleans before save.
    if (this.chrome.navbar?.links) {
      this.chrome.navbar.links = this.chrome.navbar.links.map((l) => ({
        ...l,
        enabled: l.enabled !== false,
      }));
    }
    if (this.chrome.footer?.quick_links) {
      this.chrome.footer.quick_links = this.chrome.footer.quick_links.map((l) => ({
        ...l,
        enabled: l.enabled !== false,
      }));
    }
    if (this.chrome.footer?.account_links) {
      this.chrome.footer.account_links = this.chrome.footer.account_links.map((l) => ({
        ...l,
        enabled: l.enabled !== false,
      }));
    }
    const payload: HomeTemplate = {
      version: this.version,
      chrome: this.chrome,
      sections: this.sections,
      newsletter: this.newsletter,
    };
    this.admin.updateHomeTemplate(payload).subscribe({
      next: (tpl) => {
        this.applyTemplate(tpl);
        this.publicSettings.invalidate();
        this.saving = false;
        this.success = 'Template home salvato.';
        this.notify.success('Template home salvato.');
      },
      error: (err) => {
        this.saving = false;
        this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
        this.notify.error(this.error);
      },
    });
  }

  async resetDefaults(): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Ripristinare default?',
      text: 'Le modifiche non salvate andranno perse.',
      confirmText: 'Ripristina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.saving = true;
    this.error = null;
    this.admin.resetHomeTemplate().subscribe({
      next: (tpl) => {
        this.applyTemplate(tpl);
        this.publicSettings.invalidate();
        this.editingSectionId = null;
        this.saving = false;
        this.success = 'Template ripristinato.';
        this.notify.success('Template ripristinato.');
      },
      error: (err) => {
        this.saving = false;
        this.error = extractErrorMessage(err, 'Ripristino non riuscito.');
        this.notify.error(this.error);
      },
    });
  }

  private cloneLinks(source: HomeChromeLink[] | undefined, fallback: HomeChromeLink[]): HomeChromeLink[] {
    // Respect saved list as-is (including empty = all removed, and enabled=false).
    // Fallback only when the stored list is missing (undefined/null).
    const list: HomeChromeLink[] = (Array.isArray(source) ? source : fallback).map((l) => ({
      label: l.label || '',
      path: l.path || '/',
      enabled: l.enabled !== false,
    }));
    return list;
  }

  trackByIndex(index: number): number {
    return index;
  }

  addNavLink(): void {
    this.chrome.navbar!.links = [...(this.chrome.navbar!.links || []), { label: 'Nuovo', path: '/', enabled: true }];
  }

  removeNavLink(index: number): void {
    const links = [...(this.chrome.navbar!.links || [])];
    links.splice(index, 1);
    this.chrome.navbar!.links = links;
  }

  dropNavLink(event: CdkDragDrop<HomeChromeLink[]>): void {
    if (!this.chrome.navbar?.links || event.previousIndex === event.currentIndex) {
      return;
    }
    const links = [...this.chrome.navbar.links];
    moveItemInArray(links, event.previousIndex, event.currentIndex);
    this.chrome.navbar.links = links;
  }

  addFooterLink(kind: 'quick_links' | 'account_links'): void {
    const current = [...(this.chrome.footer![kind] || [])];
    current.push({ label: 'Nuovo', path: '/', enabled: true });
    this.chrome.footer![kind] = current;
  }

  removeFooterLink(kind: 'quick_links' | 'account_links', index: number): void {
    const current = [...(this.chrome.footer![kind] || [])];
    current.splice(index, 1);
    this.chrome.footer![kind] = current;
  }

  dropFooterLink(kind: 'quick_links' | 'account_links', event: CdkDragDrop<HomeChromeLink[]>): void {
    if (!this.chrome.footer?.[kind] || event.previousIndex === event.currentIndex) {
      return;
    }
    const links = [...this.chrome.footer[kind]!];
    moveItemInArray(links, event.previousIndex, event.currentIndex);
    this.chrome.footer[kind] = links;
  }

  private cloneContactRows(source: HomeChromeContactRow[] | undefined): HomeChromeContactRow[] {
    if (!Array.isArray(source)) {
      return [];
    }
    return source.map((row) => ({
      label: String(row?.label || ''),
      value: String(row?.value || ''),
      href: String(row?.href || ''),
      enabled: row?.enabled !== false,
    }));
  }

  addContactRow(preset?: Partial<HomeChromeContactRow>): void {
    if (!this.chrome.footer) {
      return;
    }
    const rows = [...(this.chrome.footer.contact_rows || [])];
    rows.push({
      label: preset?.label || 'Nuova riga',
      value: preset?.value || '',
      href: preset?.href || '',
      enabled: preset?.enabled !== false,
    });
    this.chrome.footer.contact_rows = rows;
  }

  removeContactRow(index: number): void {
    if (!this.chrome.footer?.contact_rows) {
      return;
    }
    const rows = [...this.chrome.footer.contact_rows];
    rows.splice(index, 1);
    this.chrome.footer.contact_rows = rows;
  }

  dropContactRow(event: CdkDragDrop<HomeChromeContactRow[]>): void {
    if (!this.chrome.footer?.contact_rows || event.previousIndex === event.currentIndex) {
      return;
    }
    const rows = [...this.chrome.footer.contact_rows];
    moveItemInArray(rows, event.previousIndex, event.currentIndex);
    this.chrome.footer.contact_rows = rows;
  }

  insertContactFromProfile(kind: 'address' | 'phone' | 'email' | 'hours'): void {
    const r = this.profileRestaurant;
    if (kind === 'address') {
      const addr = r?.address;
      const line = [addr?.street, [addr?.postal_code, addr?.city].filter(Boolean).join(' '), addr?.province ? `(${addr.province})` : '']
        .filter(Boolean)
        .join(', ');
      this.addContactRow({
        label: 'Indirizzo / Sede',
        value: line || 'Via Padova 108/110, 95127 Catania (CT)',
        href: '',
      });
      return;
    }
    if (kind === 'phone') {
      const phone = (r?.phone || '+39 342 551 9833').trim();
      const digits = phone.replace(/[^\d+]/g, '');
      this.addContactRow({
        label: 'Telefono',
        value: phone,
        href: digits ? `tel:${digits.replace(/\s+/g, '')}` : '',
      });
      return;
    }
    if (kind === 'email') {
      const email = (r?.email || 'info@chepizzact.com').trim();
      this.addContactRow({
        label: 'Email',
        value: email,
        href: email ? `mailto:${email}` : '',
      });
      return;
    }
    const lines = formatOpeningHoursWeek(this.profileHours);
    this.addContactRow({
      label: 'Orari',
      value: lines.join('\n'),
      href: '',
    });
  }

  populateContactRowsFromProfile(): void {
    if (!this.chrome.footer) {
      return;
    }
    this.chrome.footer.contact_rows = [];
    this.insertContactFromProfile('address');
    this.insertContactFromProfile('phone');
    this.insertContactFromProfile('email');
    this.insertContactFromProfile('hours');
    this.notify.info('Righe contatti compilate dal profilo. Salva per pubblicarle.');
  }

  get footerColumns(): FooterColumnId[] {
    return this.chrome.footer?.column_order?.length
      ? this.chrome.footer.column_order
      : [...DEFAULT_FOOTER_COLUMN_ORDER];
  }

  dropFooterColumn(event: CdkDragDrop<FooterColumnId[]>): void {
    if (!this.chrome.footer || event.previousIndex === event.currentIndex) {
      return;
    }
    const cols = [...this.footerColumns];
    moveItemInArray(cols, event.previousIndex, event.currentIndex);
    this.chrome.footer.column_order = cols;
  }

  isFooterColumnVisible(id: FooterColumnId): boolean {
    const foot = this.chrome.footer as Record<string, unknown> | undefined;
    if (!foot) {
      return true;
    }
    const key = this.footerColumnMeta[id].visibilityKey;
    if (!key) {
      return true;
    }
    return foot[key] !== false;
  }

  setFooterColumnVisible(id: FooterColumnId, visible: boolean): void {
    const foot = this.chrome.footer;
    if (!foot) {
      return;
    }
    const key = this.footerColumnMeta[id].visibilityKey as keyof typeof foot | '';
    if (!key) {
      return;
    }
    (foot as Record<string, unknown>)[key] = visible;
    if (id === 'contacts') {
      foot.show_address = visible;
      foot.show_contacts = visible;
    }
  }

  private normalizeColumnOrder(order: FooterColumnId[] | undefined): FooterColumnId[] {
    const allowed = new Set<string>(DEFAULT_FOOTER_COLUMN_ORDER);
    const cleaned = (order || [])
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
