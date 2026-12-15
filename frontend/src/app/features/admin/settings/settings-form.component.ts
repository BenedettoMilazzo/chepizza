import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { Subscription } from 'rxjs';
import { AdminService } from '../../../services/admin.service';
import { RestaurantSettingsService } from '../../../services/restaurant-settings.service';
import { NotifyService } from '../../../services/notify.service';
import { OpeningHour } from '../../../models';
import { extractErrorMessage } from '../admin-utils';
import {
  BrandingMap,
  BrandingSlotEntry,
  BRANDING_LOGO_DEFAULTS,
  BRANDING_LOGO_MAX,
  BRANDING_LOGO_MIN,
  resolveMediaUrl,
} from '../../../utils/media-url';

type SettingsTab =
  | 'profile'
  | 'branding'
  | 'google'
  | 'email'
  | 'seo'
  | 'tracking'
  | 'getresponse'
  | 'mailchimp'
  | 'meta'
  | 'openai'
  | 'elencomenu'
  | 'gdpr'
  | 'permissions'
  | 'payments'
  | 'whatsapp'
  | 'telegram';

const DAY_LABELS = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];

const SIDEBAR_KEYS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'home', label: 'Home' },
  { id: 'products', label: 'Prodotti' },
  { id: 'categories', label: 'Categorie' },
  { id: 'supplements', label: 'Supplementi' },
  { id: 'orders', label: 'Ordini' },
  { id: 'customers', label: 'Clienti' },
  { id: 'users', label: 'Utenti' },
  { id: 'site_editor', label: 'Editor site' },
  { id: 'qr_tables', label: 'QR & Tavoli' },
  { id: 'reservations', label: 'Prenotazioni' },
  { id: 'stats', label: 'Statistiche' },
  { id: 'coupons', label: 'Coupon' },
  { id: 'zones', label: 'Zone consegna' },
  { id: 'settings', label: 'Impostazioni' },
];

const PANEL_ROLES = ['admin', 'editor', 'rider', 'pizzaiolo'];

@Component({
  selector: 'app-admin-settings-form',
  templateUrl: './settings-form.component.html',
  styleUrls: ['./settings-form.component.scss'],
})
export class SettingsFormComponent implements OnInit, OnDestroy {
  loading = true;
  saving = false;
  error: string | null = null;
  success: string | null = null;
  activeTab: SettingsTab = 'profile';
  openingHours: OpeningHour[] = [];
  branding: BrandingMap = {};
  mapLat = 37.5079;
  mapLng = 15.083;
  seoOgBroken = false;
  seoTwBroken = false;
  brandingUploading: string | null = null;
  seoUploading: 'og_image' | 'twitter_image' | null = null;
  seoGenerating: 'sitemap' | 'robots' | 'both' | null = null;
  /** Visible (text) state for Google API secret/key fields. */
  revealFields: Record<string, boolean> = {};
  /** Ordered sidebar nav ids (drag-and-drop in Permessi). */
  sidebarOrder: string[] = SIDEBAR_KEYS.map((k) => k.id);
  elencomenuSyncing = false;
  elencomenuLastSyncAt: string | null = null;
  elencomenuLastStats: { categories?: number; products?: number; supplements?: number; source?: string } | null =
    null;
  elencomenuLastError: string | null = null;
  elencomenuLastPushAt: string | null = null;
  elencomenuLastPushError: string | null = null;
  private routeSub?: Subscription;
  /** Snapshot of gdpr policy bodies so Impostazioni save does not wipe Editor site content. */
  private loadedGdpr: Record<string, unknown> = {};

  readonly dayLabels = DAY_LABELS;
  readonly sidebarKeys = SIDEBAR_KEYS;
  readonly panelRoles = PANEL_ROLES;
  readonly logoHeightMin = BRANDING_LOGO_MIN;
  readonly logoHeightMax = BRANDING_LOGO_MAX;
  readonly brandingSlots: Array<{
    id: string;
    label: string;
    sizeable: boolean;
    hint: string;
  }> = [
    { id: 'navbar', label: 'Logo navbar', sizeable: true, hint: 'Header del sito pubblico' },
    { id: 'footer', label: 'Logo footer', sizeable: true, hint: 'Piè di pagina' },
    { id: 'sidebar', label: 'Logo sidebar panel', sizeable: true, hint: 'Menu laterale admin' },
    { id: 'fallback', label: 'Logo fallback', sizeable: true, hint: 'Usato se manca lo slot specifico' },
    { id: 'favicon', label: 'Favicon', sizeable: false, hint: 'Icona scheda browser' },
    { id: 'breadcrumb', label: 'Breadcrumb', sizeable: true, hint: 'Pagine interne / banner' },
  ];

  readonly tabs: Array<{ id: SettingsTab; label: string; icon: string }> = [
    { id: 'profile', label: 'Profilo', icon: 'bi-building' },
    { id: 'branding', label: 'Branding', icon: 'bi-palette' },
    { id: 'google', label: 'Google API', icon: 'bi-google' },
    { id: 'email', label: 'Email', icon: 'bi-envelope' },
    { id: 'seo', label: 'SEO', icon: 'bi-search' },
    { id: 'tracking', label: 'Tracking', icon: 'bi-graph-up-arrow' },
    { id: 'getresponse', label: 'GetResponse', icon: 'bi-mailbox' },
    { id: 'mailchimp', label: 'Mailchimp', icon: 'bi-envelope-paper' },
    { id: 'meta', label: 'Meta API', icon: 'bi-meta' },
    { id: 'openai', label: 'OpenAI', icon: 'bi-robot' },
    { id: 'elencomenu', label: 'ElencoMenu', icon: 'bi-cloud-download' },
    { id: 'gdpr', label: 'GDPR', icon: 'bi-shield-check' },
    { id: 'permissions', label: 'Permessi', icon: 'bi-shield-lock' },
    { id: 'payments', label: 'Pagamenti', icon: 'bi-credit-card' },
    { id: 'whatsapp', label: 'WhatsApp', icon: 'bi-whatsapp' },
    { id: 'telegram', label: 'Telegram', icon: 'bi-telegram' },
  ];

  readonly form = this.fb.nonNullable.group({
    // profile
    restaurant_name: [''],
    tagline: [''],
    phone: [''],
    email: [''],
    street: [''],
    city: [''],
    province: [''],
    postal_code: [''],
    vat_number: [''],
    ateco_code: [''],
    legal_name: [''],
    delivery_enabled: [true],
    pickup_enabled: [true],
    min_order_amount: [0],
    facebook: [''],
    instagram: [''],
    tiktok: [''],
    youtube: [''],
    map_lat: [37.5079],
    map_lng: [15.083],
    map_zoom: [16],
    // google — maps
    google_maps_key: [''],
    google_map_id: [''],
    google_maps_region: ['IT'],
    google_maps_language: ['it'],
    google_maps_libraries_places: [true],
    google_maps_libraries_geometry: [true],
    google_geocoding_enabled: [true],
    google_places_autocomplete: [true],
    // google — reviews / place
    google_place_id: [''],
    google_reviews_enabled: [true],
    google_reviews_max: [5],
    google_reviews_min_rating: [0],
    google_reviews_language: ['it'],
    google_reviews_sort: ['most_relevant'],
    google_reviews_cache_minutes: [60],
    // google — recaptcha
    google_recaptcha_site: [''],
    google_recaptcha_secret: [''],
    google_recaptcha_version: ['v3'],
    google_recaptcha_score: [0.5],
    // google — oauth
    google_oauth_client_id: [''],
    google_oauth_client_secret: [''],
    google_oauth_redirect_uri: [''],
    google_oauth_enabled: [false],
    // google — calendar / translation / search console
    google_calendar_id: [''],
    google_calendar_api_key: [''],
    google_translation_key: [''],
    google_translation_default_lang: ['it'],
    google_search_console_verification: [''],
    // email — hosting defaults mail.chepizzact.com
    smtp_host: ['mail.chepizzact.com'],
    smtp_port: [465],
    smtp_encryption: ['ssl'],
    smtp_username: [''],
    smtp_password: [''],
    smtp_from_address: [''],
    smtp_from_name: ['Che Pizza!'],
    imap_host: ['mail.chepizzact.com'],
    imap_port: [993],
    imap_encryption: ['ssl'],
    imap_username: [''],
    imap_password: [''],
    order_notify_admin_emails: [''],
    order_notify_kitchen_emails: [''],
    // seo — base
    seo_title: [''],
    seo_description: [''],
    seo_keywords: [''],
    seo_author: [''],
    seo_robots: ['index,follow'],
    seo_canonical: [''],
    seo_sitemap_url: [''],
    seo_theme_color: ['#E30613'],
    seo_geo_region: ['IT-CT'],
    seo_geo_placename: ['Catania'],
    // Open Graph
    seo_og_title: [''],
    seo_og_description: [''],
    seo_og_type: ['restaurant.restaurant'],
    seo_og_site_name: [''],
    seo_og_locale: ['it_IT'],
    seo_og_url: [''],
    seo_og_image: [''],
    seo_og_image_alt: [''],
    // Twitter Card
    seo_twitter_card: ['summary_large_image'],
    seo_twitter_site: [''],
    seo_twitter_creator: [''],
    seo_twitter_title: [''],
    seo_twitter_description: [''],
    seo_twitter_image: [''],
    // structured data
    seo_jsonld: [''],
    // verification
    seo_google_site_verification: [''],
    seo_bing_verification: [''],
    seo_yandex_verification: [''],
    seo_pinterest_verification: [''],
    // tracking
    gtm_id: [''],
    ga4_id: [''],
    google_ads_id: [''],
    meta_pixel_id: [''],
    // getresponse
    getresponse_api_key: [''],
    getresponse_list_id: [''],
    getresponse_sync: [false],
    // mailchimp
    mailchimp_api_key: [''],
    mailchimp_audience_id: [''],
    mailchimp_sync: [false],
    // meta
    meta_app_id: [''],
    meta_app_secret: [''],
    meta_page_id: [''],
    meta_page_token: [''],
    meta_instagram_id: [''],
    meta_instagram_token: [''],
    // payments
    pay_cash: [true],
    pay_bank: [false],
    pay_bank_iban: [''],
    pay_bank_holder: [''],
    pay_paypal: [false],
    pay_paypal_client: [''],
    pay_paypal_secret: [''],
    pay_nexi: [false],
    pay_nexi_alias: [''],
    pay_nexi_secret: [''],
    pay_stripe: [false],
    pay_stripe_public: [''],
    pay_stripe_secret: [''],
    // whatsapp
    wa_number: [''],
    wa_message: ['Ciao! Vorrei ordinare da Che Pizza'],
    wa_label: ['WhatsApp'],
    wa_widget: [true],
    wa_position: ['right'],
    // telegram
    tg_bot_token: [''],
    tg_chat_id: [''],
    tg_notify_orders: [false],
    // openai
    openai_enabled: [false],
    openai_api_key: [''],
    openai_model: ['gpt-4o-mini'],
    openai_organization: [''],
    openai_widget_enabled: [false],
    openai_widget_position: ['bottom-right'],
    openai_widget_pages: ['all'],
    // elencomenu
    elencomenu_enabled: [true],
    elencomenu_push_enabled: [true],
    elencomenu_slug: ['che-pizza-3'],
    elencomenu_api_token: [''],
    elencomenu_base_url: ['https://elencomenu.it'],
    // gdpr
    gdpr_privacy_url: ['/privacy'],
    gdpr_cookie_policy_url: ['/cookie-policy'],
    gdpr_terms_url: ['/termini-e-condizioni'],
    gdpr_privacy_title: ['Privacy policy'],
    gdpr_privacy_body: [''],
    gdpr_cookie_title: ['Cookie policy'],
    gdpr_cookie_body: [''],
    gdpr_terms_title: ['Termini e condizioni'],
    gdpr_terms_body: [''],
    gdpr_cookie_banner_enabled: [true],
    gdpr_cookie_banner_text: [
      'Usiamo cookie tecnici e, previo consenso, cookie di analisi. Consulta la cookie policy per i dettagli.',
    ],
    gdpr_cookie_accept_label: ['Accetta'],
    gdpr_cookie_reject_label: ['Rifiuta'],
    gdpr_cookie_manage_label: ['Gestisci'],
    // CMS pages
    pages_chi_siamo_title: ['Chi siamo'],
    pages_chi_siamo_body: [''],
    pages_offerte_title: ['Offerte'],
    pages_offerte_body: [''],
    pages_contatti_title: ['Contatti'],
    pages_contatti_body: [''],
    pages_contatti_show_map: [true],
    pages_contatti_show_form: [true],
  });

  /** role -> nav id -> allowed */
  permissions: Record<string, Record<string, boolean>> = {};

  constructor(
    private readonly fb: FormBuilder,
    private readonly admin: AdminService,
    private readonly publicSettings: RestaurantSettingsService,
    private readonly notify: NotifyService,
    private readonly sanitizer: DomSanitizer,
    private readonly route: ActivatedRoute,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.initDefaultPermissions();
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const raw = (params.get('tab') || 'profile').toLowerCase();
      if (raw === 'pages') {
        void this.router.navigateByUrl('/admin/pagine', { replaceUrl: true });
        return;
      }
      const match = this.tabs.find((t) => t.id === raw);
      const tab = (match?.id || 'profile') as SettingsTab;
      if (!match && raw !== 'profile') {
        void this.router.navigate(['/admin/impostazioni', 'profile'], { replaceUrl: true });
        return;
      }
      this.activeTab = tab;
    });
    this.load();
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
  }

  setTab(tab: SettingsTab): void {
    if (this.activeTab === tab) {
      return;
    }
    this.success = null;
    void this.router.navigate(['/admin/impostazioni', tab]);
  }

  private initDefaultPermissions(): void {
    const defaults: Record<string, string[]> = {
      admin: SIDEBAR_KEYS.map((k) => k.id),
      editor: [
        'dashboard',
        'home',
        'products',
        'categories',
        'supplements',
        'orders',
        'customers',
        'site_editor',
        'qr_tables',
        'reservations',
        'stats',
      ],
      rider: ['dashboard', 'orders', 'stats'],
      pizzaiolo: ['dashboard', 'orders', 'stats'],
    };
    PANEL_ROLES.forEach((role) => {
      this.permissions[role] = {};
      SIDEBAR_KEYS.forEach((k) => {
        this.permissions[role][k.id] = (defaults[role] || []).includes(k.id);
      });
    });
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.admin.getSettings().subscribe({
      next: (data) => {
        const s = (data.settings || {}) as Record<string, any>;
        const restaurant = (s['restaurant'] || {}) as Record<string, any>;
        const address = (restaurant['address'] || {}) as Record<string, string>;
        const ordering = (s['ordering'] || {}) as Record<string, any>;
        const contact = (s['contact'] || {}) as Record<string, string>;
        const google = (s['google'] || {}) as Record<string, any>;
        const emailCfg = (s['email'] || {}) as Record<string, any>;
        const seo = (s['seo'] || {}) as Record<string, any>;
        const tracking = (s['tracking'] || {}) as Record<string, any>;
        const getresponse = (s['getresponse'] || {}) as Record<string, any>;
        const mailchimp = (s['mailchimp'] || {}) as Record<string, any>;
        const meta = (s['meta'] || {}) as Record<string, any>;
        const payments = (s['payments'] || {}) as Record<string, any>;
        const whatsapp = (s['whatsapp'] || {}) as Record<string, any>;
        const telegram = (s['telegram'] || {}) as Record<string, any>;
        const openai = (s['openai'] || {}) as Record<string, any>;
        const elencomenu = (s['elencomenu'] || {}) as Record<string, any>;
        const gdpr = (s['gdpr'] || {}) as Record<string, any>;
        this.loadedGdpr = { ...gdpr };
        this.elencomenuLastSyncAt = elencomenu['last_sync_at'] ? String(elencomenu['last_sync_at']) : null;
        this.elencomenuLastStats =
          elencomenu['last_sync_stats'] && typeof elencomenu['last_sync_stats'] === 'object'
            ? elencomenu['last_sync_stats']
            : null;
        this.elencomenuLastError = elencomenu['last_sync_error']
          ? String(elencomenu['last_sync_error'])
          : null;
        this.elencomenuLastPushAt = elencomenu['last_push_at'] ? String(elencomenu['last_push_at']) : null;
        this.elencomenuLastPushError = elencomenu['last_push_error']
          ? String(elencomenu['last_push_error'])
          : null;
        const pages = (s['pages'] || {}) as Record<string, any>;
        const chiSiamo = (pages['chi_siamo'] || {}) as Record<string, any>;
        const offerte = (pages['offerte'] || {}) as Record<string, any>;
        const contatti = (pages['contatti'] || {}) as Record<string, any>;
        const map = (s['map'] || {}) as Record<string, any>;
        this.branding = this.normalizeBrandingMap((s['branding'] || {}) as BrandingMap);

        if (s['sidebar_permissions'] && typeof s['sidebar_permissions'] === 'object') {
          const stored = s['sidebar_permissions'] as Record<string, Record<string, boolean>>;
          PANEL_ROLES.forEach((role) => {
            const row = stored[role];
            if (!row || typeof row !== 'object') {
              return;
            }
            this.permissions[role] = { ...(this.permissions[role] || {}), ...row };
          });
        }
        // Soft-migrate: ensure new sidebar keys (e.g. reservations) exist for every role.
        PANEL_ROLES.forEach((role) => {
          SIDEBAR_KEYS.forEach((k) => {
            if (!Object.prototype.hasOwnProperty.call(this.permissions[role] || {}, k.id)) {
              const defaultsOn =
                role === 'admin' ||
                (role === 'editor' &&
                  [
                    'dashboard',
                    'home',
                    'products',
                    'categories',
                    'supplements',
                    'orders',
                    'customers',
                    'site_editor',
                    'qr_tables',
                    'reservations',
                    'stats',
                  ].includes(k.id));
              this.permissions[role] = this.permissions[role] || {};
              this.permissions[role][k.id] = defaultsOn;
            }
          });
        });
        this.sidebarOrder = this.normalizeSidebarOrder(s['sidebar_order']);

        this.mapLat = Number(map['lat'] ?? 37.5079);
        this.mapLng = Number(map['lng'] ?? 15.083);

        this.form.patchValue({
          restaurant_name: String(restaurant['name'] || ''),
          tagline: String(restaurant['tagline'] || ''),
          phone: String(restaurant['phone'] || ''),
          email: String(restaurant['email'] || ''),
          street: address['street'] || '',
          city: address['city'] || '',
          province: address['province'] || '',
          postal_code: address['postal_code'] || '',
          vat_number: String(restaurant['vat_number'] || ''),
          ateco_code: String(restaurant['ateco_code'] || ''),
          legal_name: String(restaurant['legal_name'] || ''),
          delivery_enabled: ordering['delivery_enabled'] !== false,
          pickup_enabled: ordering['pickup_enabled'] !== false,
          min_order_amount: Number(ordering['min_order_amount'] || 0),
          facebook: contact['facebook'] || '',
          instagram: contact['instagram'] || '',
          tiktok: contact['tiktok'] || '',
          youtube: contact['youtube'] || '',
          map_lat: this.mapLat,
          map_lng: this.mapLng,
          map_zoom: Number(map['zoom'] ?? 16),
          google_maps_key: google['maps_key'] || '',
          google_map_id: google['map_id'] || '',
          google_maps_region: google['maps_region'] || 'IT',
          google_maps_language: google['maps_language'] || 'it',
          google_maps_libraries_places: google['maps_libraries_places'] !== false,
          google_maps_libraries_geometry: google['maps_libraries_geometry'] !== false,
          google_geocoding_enabled: google['geocoding_enabled'] !== false,
          google_places_autocomplete: google['places_autocomplete'] !== false,
          google_place_id: google['place_id'] || '',
          google_reviews_enabled: google['reviews_enabled'] !== false,
          google_reviews_max: Number(google['reviews_max'] ?? 5),
          google_reviews_min_rating: Number(google['reviews_min_rating'] ?? 0),
          google_reviews_language: google['reviews_language'] || 'it',
          google_reviews_sort: google['reviews_sort'] || 'most_relevant',
          google_reviews_cache_minutes: Number(google['reviews_cache_minutes'] ?? 60),
          google_recaptcha_site: google['recaptcha_site'] || '',
          google_recaptcha_secret: google['recaptcha_secret'] || '',
          google_recaptcha_version: google['recaptcha_version'] || 'v3',
          google_recaptcha_score: Number(google['recaptcha_score'] ?? 0.5),
          google_oauth_client_id: google['oauth_client_id'] || '',
          google_oauth_client_secret: google['oauth_client_secret'] || '',
          google_oauth_redirect_uri: google['oauth_redirect_uri'] || '',
          google_oauth_enabled: !!google['oauth_enabled'],
          google_calendar_id: google['calendar_id'] || '',
          google_calendar_api_key: google['calendar_api_key'] || '',
          google_translation_key: google['translation_key'] || '',
          google_translation_default_lang: google['translation_default_lang'] || 'it',
          google_search_console_verification: google['search_console_verification'] || '',
          smtp_host: emailCfg['smtp_host'] || 'mail.chepizzact.com',
          smtp_port: Number(emailCfg['smtp_port'] || 465),
          smtp_encryption: emailCfg['smtp_encryption'] || 'ssl',
          smtp_username: emailCfg['smtp_username'] || '',
          smtp_password: emailCfg['smtp_password'] || '',
          smtp_from_address: emailCfg['smtp_from_address'] || '',
          smtp_from_name: emailCfg['smtp_from_name'] || 'Che Pizza!',
          imap_host: emailCfg['imap_host'] || 'mail.chepizzact.com',
          imap_port: Number(emailCfg['imap_port'] || 993),
          imap_encryption: emailCfg['imap_encryption'] || 'ssl',
          imap_username: emailCfg['imap_username'] || '',
          imap_password: emailCfg['imap_password'] || '',
          order_notify_admin_emails: emailCfg['order_notify_admin_emails'] || '',
          order_notify_kitchen_emails: emailCfg['order_notify_kitchen_emails'] || '',
          seo_title: seo['title'] || '',
          seo_description: seo['description'] || '',
          seo_keywords: seo['keywords'] || '',
          seo_author: seo['author'] || '',
          seo_robots: seo['robots'] || 'index,follow',
          seo_canonical: seo['canonical'] || '',
          seo_sitemap_url: seo['sitemap_url'] || '',
          seo_theme_color: seo['theme_color'] || '#E30613',
          seo_geo_region: seo['geo_region'] || 'IT-CT',
          seo_geo_placename: seo['geo_placename'] || 'Catania',
          seo_og_title: seo['og_title'] || '',
          seo_og_description: seo['og_description'] || '',
          seo_og_type: seo['og_type'] || 'restaurant.restaurant',
          seo_og_site_name: seo['og_site_name'] || '',
          seo_og_locale: seo['og_locale'] || 'it_IT',
          seo_og_url: seo['og_url'] || '',
          seo_og_image: seo['og_image'] || '',
          seo_og_image_alt: seo['og_image_alt'] || '',
          seo_twitter_card: seo['twitter_card'] || 'summary_large_image',
          seo_twitter_site: seo['twitter_site'] || '',
          seo_twitter_creator: seo['twitter_creator'] || '',
          seo_twitter_title: seo['twitter_title'] || '',
          seo_twitter_description: seo['twitter_description'] || '',
          seo_twitter_image: seo['twitter_image'] || '',
          seo_jsonld: seo['jsonld'] || '',
          seo_google_site_verification:
            seo['google_site_verification'] || google['search_console_verification'] || '',
          seo_bing_verification: seo['bing_verification'] || '',
          seo_yandex_verification: seo['yandex_verification'] || '',
          seo_pinterest_verification: seo['pinterest_verification'] || '',
          gtm_id: tracking['gtm_id'] || '',
          ga4_id: tracking['ga4_id'] || '',
          google_ads_id: tracking['google_ads_id'] || '',
          meta_pixel_id: tracking['meta_pixel_id'] || '',
          getresponse_api_key: getresponse['api_key'] || '',
          getresponse_list_id: getresponse['list_id'] || '',
          getresponse_sync: !!getresponse['sync'],
          mailchimp_api_key: mailchimp['api_key'] || '',
          mailchimp_audience_id: mailchimp['audience_id'] || '',
          mailchimp_sync: !!mailchimp['sync'],
          meta_app_id: meta['app_id'] || '',
          meta_app_secret: meta['app_secret'] || '',
          meta_page_id: meta['page_id'] || '',
          meta_page_token: meta['page_token'] || '',
          meta_instagram_id: meta['instagram_id'] || '',
          meta_instagram_token: meta['instagram_token'] || '',
          pay_cash: payments['cash'] !== false,
          pay_bank: !!payments['bank'],
          pay_bank_iban: payments['bank_iban'] || '',
          pay_bank_holder: payments['bank_holder'] || '',
          pay_paypal: !!payments['paypal'],
          pay_paypal_client: payments['paypal_client'] || '',
          pay_paypal_secret: payments['paypal_secret'] || '',
          pay_nexi: !!payments['nexi'],
          pay_nexi_alias: payments['nexi_alias'] || '',
          pay_nexi_secret: payments['nexi_secret'] || '',
          pay_stripe: !!payments['stripe'],
          pay_stripe_public: payments['stripe_public'] || '',
          pay_stripe_secret: payments['stripe_secret'] || '',
          wa_number: whatsapp['number'] || contact['whatsapp'] || '',
          wa_message: whatsapp['message'] || 'Ciao! Vorrei ordinare da Che Pizza',
          wa_label: whatsapp['label'] || 'WhatsApp',
          wa_widget: whatsapp['widget'] !== false,
          wa_position: whatsapp['position'] === 'left' ? 'left' : 'right',
          tg_bot_token: telegram['bot_token'] || '',
          tg_chat_id: telegram['chat_id'] || '',
          tg_notify_orders: !!telegram['notify_orders'],
          openai_enabled: !!openai['enabled'],
          openai_api_key: openai['api_key'] || '',
          openai_model: openai['model'] || 'gpt-4o-mini',
          openai_organization: openai['organization'] || '',
          openai_widget_enabled: !!openai['widget_enabled'],
          openai_widget_position: openai['widget_position'] || 'bottom-right',
          openai_widget_pages: Array.isArray(openai['widget_pages'])
            ? openai['widget_pages'].join(', ')
            : openai['widget_pages'] || 'all',
          elencomenu_enabled: elencomenu['enabled'] !== false,
          elencomenu_push_enabled:
            elencomenu['push_enabled'] !== undefined
              ? !!elencomenu['push_enabled']
              : !!(elencomenu['api_token'] || elencomenu['api_token_set']),
          elencomenu_slug: elencomenu['slug'] || 'che-pizza-3',
          elencomenu_api_token: elencomenu['api_token'] || '',
          elencomenu_base_url: elencomenu['base_url'] || 'https://elencomenu.it',
          gdpr_privacy_url: gdpr['privacy_url'] || '/privacy',
          gdpr_cookie_policy_url: gdpr['cookie_policy_url'] || '/cookie-policy',
          gdpr_terms_url: gdpr['terms_url'] || '/termini-e-condizioni',
          gdpr_privacy_title: gdpr['privacy_title'] || 'Privacy policy',
          gdpr_privacy_body: gdpr['privacy_body'] || '',
          gdpr_cookie_title: gdpr['cookie_title'] || 'Cookie policy',
          gdpr_cookie_body: gdpr['cookie_body'] || '',
          gdpr_terms_title: gdpr['terms_title'] || 'Termini e condizioni',
          gdpr_terms_body: gdpr['terms_body'] || '',
          gdpr_cookie_banner_enabled: gdpr['cookie_banner_enabled'] !== false,
          gdpr_cookie_banner_text:
            gdpr['cookie_banner_text'] ||
            'Usiamo cookie tecnici e, previo consenso, cookie di analisi. Consulta la cookie policy per i dettagli.',
          gdpr_cookie_accept_label: gdpr['cookie_banner_accept_label'] || 'Accetta',
          gdpr_cookie_reject_label: gdpr['cookie_banner_reject_label'] || 'Rifiuta',
          gdpr_cookie_manage_label: gdpr['cookie_banner_manage_label'] || 'Gestisci',
          pages_chi_siamo_title: chiSiamo['title'] || 'Chi siamo',
          pages_chi_siamo_body: chiSiamo['body'] || '',
          pages_offerte_title: offerte['title'] || 'Offerte',
          pages_offerte_body: offerte['body'] || '',
          pages_contatti_title: contatti['title'] || 'Contatti',
          pages_contatti_body: contatti['body'] || '',
          pages_contatti_show_map: contatti['show_map'] !== false,
          pages_contatti_show_form: contatti['show_form'] !== false,
        });

        this.openingHours = (data.opening_hours || []).map((h) => ({ ...h }));
        if (!this.openingHours.length) {
          this.openingHours = Array.from({ length: 7 }, (_, day) => ({
            day_of_week: day,
            opens_at: '11:30',
            closes_at: '23:00',
            is_closed: day === 1,
          }));
        }
        this.loading = false;
        setTimeout(() => this.renderOsmMap(), 0);
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare le impostazioni.');
      },
    });
  }

  submit(): void {
    if (this.saving) return;
    this.saving = true;
    this.error = null;
    this.success = null;
    const v = this.form.getRawValue();
    this.mapLat = Number(v.map_lat);
    this.mapLng = Number(v.map_lng);

    const payload = {
      settings: {
        restaurant: {
          name: v.restaurant_name,
          tagline: v.tagline,
          phone: v.phone,
          email: v.email,
          vat_number: v.vat_number,
          ateco_code: v.ateco_code,
          legal_name: v.legal_name,
          address: {
            street: v.street,
            city: v.city,
            province: v.province,
            postal_code: v.postal_code,
            country: 'IT',
          },
        },
        ordering: {
          delivery_enabled: v.delivery_enabled,
          pickup_enabled: v.pickup_enabled,
          min_order_amount: v.min_order_amount,
          currency: 'EUR',
          tax_included: true,
        },
        contact: {
          whatsapp: v.wa_number,
          instagram: v.instagram,
          facebook: v.facebook,
          tiktok: v.tiktok,
          youtube: v.youtube,
        },
        map: { lat: v.map_lat, lng: v.map_lng, zoom: v.map_zoom, provider: 'osm' },
        branding: this.branding,
        google: {
          maps_key: v.google_maps_key,
          map_id: v.google_map_id,
          maps_region: v.google_maps_region,
          maps_language: v.google_maps_language,
          maps_libraries_places: v.google_maps_libraries_places,
          maps_libraries_geometry: v.google_maps_libraries_geometry,
          geocoding_enabled: v.google_geocoding_enabled,
          places_autocomplete: v.google_places_autocomplete,
          place_id: v.google_place_id,
          reviews_enabled: v.google_reviews_enabled,
          reviews_max: v.google_reviews_max,
          reviews_min_rating: v.google_reviews_min_rating,
          reviews_language: v.google_reviews_language,
          reviews_sort: v.google_reviews_sort,
          reviews_cache_minutes: v.google_reviews_cache_minutes,
          recaptcha_site: v.google_recaptcha_site,
          recaptcha_secret: v.google_recaptcha_secret,
          recaptcha_version: v.google_recaptcha_version,
          recaptcha_score: v.google_recaptcha_score,
          oauth_client_id: v.google_oauth_client_id,
          oauth_client_secret: v.google_oauth_client_secret,
          oauth_redirect_uri: v.google_oauth_redirect_uri,
          oauth_enabled: v.google_oauth_enabled,
          calendar_id: v.google_calendar_id,
          calendar_api_key: v.google_calendar_api_key,
          translation_key: v.google_translation_key,
          translation_default_lang: v.google_translation_default_lang,
          search_console_verification: (
            v.seo_google_site_verification ||
            v.google_search_console_verification ||
            ''
          ).trim(),
        },
        email: {
          smtp_host: v.smtp_host,
          smtp_port: v.smtp_port,
          smtp_encryption: v.smtp_encryption,
          smtp_username: v.smtp_username,
          smtp_password: v.smtp_password,
          smtp_from_address: v.smtp_from_address,
          smtp_from_name: v.smtp_from_name,
          imap_host: v.imap_host,
          imap_port: v.imap_port,
          imap_encryption: v.imap_encryption,
          imap_username: v.imap_username,
          imap_password: v.imap_password,
          order_notify_admin_emails: v.order_notify_admin_emails,
          order_notify_kitchen_emails: v.order_notify_kitchen_emails,
        },
        seo: {
          title: v.seo_title,
          description: v.seo_description,
          keywords: v.seo_keywords,
          author: v.seo_author,
          robots: v.seo_robots,
          canonical: v.seo_canonical,
          sitemap_url: v.seo_sitemap_url,
          theme_color: v.seo_theme_color,
          geo_region: v.seo_geo_region,
          geo_placename: v.seo_geo_placename,
          og_title: v.seo_og_title,
          og_description: v.seo_og_description,
          og_type: v.seo_og_type,
          og_site_name: v.seo_og_site_name,
          og_locale: v.seo_og_locale,
          og_url: v.seo_og_url,
          og_image: v.seo_og_image,
          og_image_alt: v.seo_og_image_alt,
          twitter_card: v.seo_twitter_card,
          twitter_site: v.seo_twitter_site,
          twitter_creator: v.seo_twitter_creator,
          twitter_title: v.seo_twitter_title,
          twitter_description: v.seo_twitter_description,
          twitter_image: v.seo_twitter_image,
          jsonld: v.seo_jsonld,
          google_site_verification: v.seo_google_site_verification,
          bing_verification: v.seo_bing_verification,
          yandex_verification: v.seo_yandex_verification,
          pinterest_verification: v.seo_pinterest_verification,
        },
        tracking: {
          gtm_id: v.gtm_id,
          ga4_id: v.ga4_id,
          google_ads_id: v.google_ads_id,
          meta_pixel_id: v.meta_pixel_id,
        },
        getresponse: {
          api_key: v.getresponse_api_key,
          list_id: v.getresponse_list_id,
          sync: v.getresponse_sync,
        },
        mailchimp: {
          api_key: v.mailchimp_api_key,
          audience_id: v.mailchimp_audience_id,
          sync: v.mailchimp_sync,
        },
        meta: {
          app_id: v.meta_app_id,
          app_secret: v.meta_app_secret,
          page_id: v.meta_page_id,
          page_token: v.meta_page_token,
          instagram_id: v.meta_instagram_id,
          instagram_token: v.meta_instagram_token,
        },
        sidebar_permissions: this.permissions,
        sidebar_order: this.sidebarOrder,
        payments: {
          cash: v.pay_cash,
          bank: v.pay_bank,
          bank_iban: v.pay_bank_iban,
          bank_holder: v.pay_bank_holder,
          paypal: v.pay_paypal,
          paypal_client: v.pay_paypal_client,
          paypal_secret: v.pay_paypal_secret,
          nexi: v.pay_nexi,
          nexi_alias: v.pay_nexi_alias,
          nexi_secret: v.pay_nexi_secret,
          stripe: v.pay_stripe,
          stripe_public: v.pay_stripe_public,
          stripe_secret: v.pay_stripe_secret,
        },
        whatsapp: {
          number: v.wa_number,
          message: v.wa_message,
          label: v.wa_label || 'WhatsApp',
          widget: v.wa_widget,
          position: v.wa_position === 'left' ? 'left' : 'right',
        },
        telegram: {
          bot_token: v.tg_bot_token,
          chat_id: v.tg_chat_id,
          notify_orders: v.tg_notify_orders,
        },
        openai: {
          enabled: v.openai_enabled,
          api_key: v.openai_api_key,
          model: v.openai_model,
          organization: v.openai_organization,
          widget_enabled: v.openai_widget_enabled,
          widget_position: v.openai_widget_position,
          widget_pages: String(v.openai_widget_pages || 'all')
            .split(',')
            .map((p: string) => p.trim())
            .filter(Boolean),
        },
        elencomenu: {
          enabled: v.elencomenu_enabled,
          push_enabled: v.elencomenu_push_enabled,
          slug: String(v.elencomenu_slug || '').trim() || 'che-pizza-3',
          api_token: v.elencomenu_api_token,
          base_url: String(v.elencomenu_base_url || '').trim() || 'https://elencomenu.it',
          last_sync_at: this.elencomenuLastSyncAt,
          last_sync_stats: this.elencomenuLastStats,
          last_sync_error: this.elencomenuLastError,
          last_push_at: this.elencomenuLastPushAt,
          last_push_error: this.elencomenuLastPushError,
        },
        gdpr: {
          privacy_url: v.gdpr_privacy_url,
          cookie_policy_url: v.gdpr_cookie_policy_url,
          terms_url: v.gdpr_terms_url,
          privacy_title: this.loadedGdpr['privacy_title'] ?? v.gdpr_privacy_title,
          privacy_body: this.loadedGdpr['privacy_body'] ?? v.gdpr_privacy_body,
          cookie_title: this.loadedGdpr['cookie_title'] ?? v.gdpr_cookie_title,
          cookie_body: this.loadedGdpr['cookie_body'] ?? v.gdpr_cookie_body,
          terms_title: this.loadedGdpr['terms_title'] ?? v.gdpr_terms_title,
          terms_body: this.loadedGdpr['terms_body'] ?? v.gdpr_terms_body,
          cookie_banner_enabled: v.gdpr_cookie_banner_enabled,
          cookie_banner_text: v.gdpr_cookie_banner_text,
          cookie_banner_accept_label: v.gdpr_cookie_accept_label,
          cookie_banner_reject_label: v.gdpr_cookie_reject_label,
          cookie_banner_manage_label: v.gdpr_cookie_manage_label,
        },
      },
      opening_hours: this.openingHours,
    };

    this.admin.updateSettings(payload as any).subscribe({
      next: () => {
        this.saving = false;
        this.success = 'Impostazioni salvate.';
        this.notify.success('Impostazioni salvate.');
        this.publicSettings.invalidate();
        this.renderOsmMap();
      },
      error: (err) => {
        this.saving = false;
        this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
        this.notify.error(this.error);
      },
    });
  }

  toggleReveal(field: string): void {
    this.revealFields[field] = !this.revealFields[field];
  }

  revealType(field: string): 'text' | 'password' {
    return this.revealFields[field] ? 'text' : 'password';
  }

  revealIcon(field: string): string {
    return this.revealFields[field] ? 'bi-eye-slash' : 'bi-eye';
  }

  revealLabel(field: string): string {
    return this.revealFields[field] ? 'Nascondi valore' : 'Mostra valore';
  }

  onSeoImageUpload(slot: 'og_image' | 'twitter_image', ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    this.seoUploading = slot;
    this.error = null;
    const fd = new FormData();
    fd.append('image', file);
    this.admin.uploadBranding(slot, fd).subscribe({
      next: (res) => {
        const url = resolveMediaUrl(res.url || (res.path ? `/storage/${res.path}` : '')) || res.url;
        if (slot === 'og_image') {
          this.form.controls.seo_og_image.setValue(url);
          this.seoOgBroken = false;
        } else {
          this.form.controls.seo_twitter_image.setValue(url);
          this.seoTwBroken = false;
        }
        this.notify.success(slot === 'og_image' ? 'Immagine Open Graph caricata.' : 'Immagine Twitter Card caricata.');
        this.seoUploading = null;
        input.value = '';
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Upload immagine SEO non riuscito.');
        this.notify.error(this.error);
        this.seoUploading = null;
        input.value = '';
      },
    });
  }

  onBrandingUpload(slot: string, ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.brandingUploading = slot;
    this.error = null;
    const fd = new FormData();
    fd.append('image', file);
    this.admin.uploadBranding(slot, fd).subscribe({
      next: (res) => {
        const url = resolveMediaUrl(res.url || (res.path ? `/storage/${res.path}` : ''));
        const prev = this.branding[slot] || {};
        this.branding = {
          ...this.branding,
          [slot]: {
            url,
            path: res.path,
            height: prev.height ?? BRANDING_LOGO_DEFAULTS[slot] ?? null,
          },
        };
        this.success = `Logo «${slot}» aggiornato.`;
        this.notify.success(`Logo «${slot}» aggiornato.`);
        this.brandingUploading = null;
        this.publicSettings.invalidate();
        input.value = '';
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Upload logo non riuscito.');
        this.notify.error(this.error);
        this.brandingUploading = null;
        input.value = '';
      },
    });
  }

  brandingPreviewUrl(slotId: string): string {
    return resolveMediaUrl(this.branding[slotId]?.url);
  }

  brandingHeight(slotId: string): number {
    const raw = Number(this.branding[slotId]?.height);
    if (Number.isFinite(raw) && raw > 0) {
      return Math.min(this.logoHeightMax, Math.max(this.logoHeightMin, Math.round(raw)));
    }
    return BRANDING_LOGO_DEFAULTS[slotId] ?? 48;
  }

  brandingPreviewMinHeight(slot: { sizeable: boolean; id: string }): number {
    if (!slot.sizeable) {
      return 96;
    }
    return Math.max(72, this.brandingHeight(slot.id) + 24);
  }

  setBrandingHeight(slotId: string, value: string | number): void {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) {
      return;
    }
    const height = Math.min(this.logoHeightMax, Math.max(this.logoHeightMin, n));
    const prev: BrandingSlotEntry = this.branding[slotId] || {};
    this.branding = {
      ...this.branding,
      [slotId]: {
        ...prev,
        height,
      },
    };
  }

  private normalizeBrandingMap(raw: BrandingMap): BrandingMap {
    const out: BrandingMap = {};
    Object.entries(raw || {}).forEach(([key, val]) => {
      const heightRaw = Number(val?.height);
      out[key] = {
        path: val?.path,
        url: resolveMediaUrl(val?.url || (val?.path ? `/storage/${val.path}` : '')),
        height:
          Number.isFinite(heightRaw) && heightRaw > 0
            ? Math.min(BRANDING_LOGO_MAX, Math.max(BRANDING_LOGO_MIN, Math.round(heightRaw)))
            : BRANDING_LOGO_DEFAULTS[key] ?? null,
      };
    });
    // Ensure sizeable slots always have a height key for the UI.
    this.brandingSlots.forEach((slot) => {
      if (!slot.sizeable) {
        return;
      }
      if (!out[slot.id]) {
        out[slot.id] = { height: BRANDING_LOGO_DEFAULTS[slot.id] ?? 48 };
      } else if (out[slot.id].height == null) {
        out[slot.id] = { ...out[slot.id], height: BRANDING_LOGO_DEFAULTS[slot.id] ?? 48 };
      }
    });
    return out;
  }

  private normalizeSidebarOrder(raw: unknown): string[] {
    const known = SIDEBAR_KEYS.map((k) => k.id);
    const fromStore = Array.isArray(raw)
      ? raw.map((x) => {
          const id = String(x);
          return id === 'gallery' ? 'site_editor' : id;
        })
      : [];
    const ordered = fromStore.filter((id) => known.includes(id));
    // de-dupe after gallery→site_editor remap
    const unique = [...new Set(ordered)];
    known.forEach((id) => {
      if (!unique.includes(id)) {
        unique.push(id);
      }
    });
    return unique;
  }

  sidebarLabel(id: string): string {
    return this.sidebarKeys.find((k) => k.id === id)?.label || id;
  }

  togglePermission(role: string, id: string, checked: boolean): void {
    if (!this.permissions[role]) {
      this.permissions[role] = {};
    }
    this.permissions[role][id] = !!checked;
  }

  setRolePermissions(role: string, enabled: boolean): void {
    if (!this.permissions[role]) {
      this.permissions[role] = {};
    }
    this.sidebarOrder.forEach((id) => {
      this.permissions[role][id] = enabled;
    });
  }

  dropSidebarOrder(event: CdkDragDrop<string[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    const next = [...this.sidebarOrder];
    moveItemInArray(next, event.previousIndex, event.currentIndex);
    this.sidebarOrder = next;
  }

  osmEmbedUrl(): SafeResourceUrl {
    const delta = 0.01;
    const lat = Number(this.form.controls.map_lat.value) || this.mapLat;
    const lng = Number(this.form.controls.map_lng.value) || this.mapLng;
    const left = lng - delta;
    const right = lng + delta;
    const top = lat + delta;
    const bottom = lat - delta;
    const url = `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${lat}%2C${lng}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  renderOsmMap(): void {
    // iframe rebinds via osmEmbedUrl()
  }

  get seoTitleLen(): number {
    return (this.form.controls.seo_title.value || '').length;
  }

  get seoDescriptionLen(): number {
    return (this.form.controls.seo_description.value || '').length;
  }

  get seoTitleOver(): boolean {
    return this.seoTitleLen > 60;
  }

  get seoDescriptionOver(): boolean {
    return this.seoDescriptionLen > 160;
  }

  get seoSerpTitle(): string {
    const t = (this.form.controls.seo_title.value || '').trim();
    return t || 'Che Pizza! — Asporto e delivery a Catania';
  }

  get seoSerpUrl(): string {
    const c = (this.form.controls.seo_canonical.value || '').trim();
    if (c) {
      return c.replace(/^https?:\/\//i, '');
    }
    return 'www.chepizza.it';
  }

  get seoSerpDescription(): string {
    const d = (this.form.controls.seo_description.value || '').trim();
    if (!d) {
      return 'Che Pizza! Catania — pizze, hamburger, senza glutine e bordo ripieno. Ordina online per asporto o delivery.';
    }
    return d.length > 160 ? `${d.slice(0, 157)}…` : d;
  }

  get seoOgImageUrl(): string {
    const raw = (this.form.controls.seo_og_image.value || '').trim();
    return resolveMediaUrl(raw) || raw;
  }

  get seoOgPreviewTitle(): string {
    return (
      (this.form.controls.seo_og_title.value || '').trim() ||
      this.seoSerpTitle
    );
  }

  get seoOgPreviewDescription(): string {
    const d = (this.form.controls.seo_og_description.value || '').trim();
    return d || this.seoSerpDescription;
  }

  get seoTwitterImageUrl(): string {
    const raw = (this.form.controls.seo_twitter_image.value || '').trim();
    if (raw) {
      return resolveMediaUrl(raw) || raw;
    }
    return this.seoOgImageUrl;
  }

  get seoTwitterPreviewTitle(): string {
    return (
      (this.form.controls.seo_twitter_title.value || '').trim() ||
      this.seoOgPreviewTitle
    );
  }

  get seoTwitterPreviewDescription(): string {
    return (
      (this.form.controls.seo_twitter_description.value || '').trim() ||
      this.seoOgPreviewDescription
    );
  }

  get seoJsonLdValid(): boolean | null {
    const raw = (this.form.controls.seo_jsonld.value || '').trim();
    if (!raw) {
      return null;
    }
    try {
      JSON.parse(raw);
      return true;
    } catch {
      return false;
    }
  }

  onSeoOgError(): void {
    this.seoOgBroken = true;
  }

  onSeoOgLoad(): void {
    this.seoOgBroken = false;
  }

  async autofillSeoFromProfile(): Promise<void> {
    const v = this.form.getRawValue();
    const name = (v.restaurant_name || 'Che Pizza!').trim();
    const city = (v.city || 'Catania').trim();
    const tagline = (v.tagline || 'Asporto e delivery').trim();
    const title = `${name} — ${tagline} a ${city}`.slice(0, 60);
    const description = (
      `${name} a ${city}: pizze, hamburger, senza glutine e bordo ripieno. ` +
      `Ordina online per asporto o delivery. ${tagline}.`
    ).slice(0, 160);
    const keywords = [
      `pizza ${city.toLowerCase()}`,
      'asporto',
      'delivery',
      'senza glutine',
      'hamburger',
      name.toLowerCase(),
    ].join(', ');
    const canonical = (v.seo_canonical || 'https://www.chepizzact.com/').trim();
    const siteName = name;
    const ogImage = (v.seo_og_image || '').trim();

    const hasContent =
      !!(v.seo_title || v.seo_description || v.seo_keywords || v.seo_og_title || v.seo_twitter_title);
    if (hasContent) {
      const ok = await this.notify.confirm({
        title: 'Compilare i campi SEO?',
        text: 'I campi meta, Open Graph e Twitter verranno sovrascritti con i dati del profilo ristorante.',
        confirmText: 'Compila',
        icon: 'question',
      });
      if (!ok) {
        return;
      }
    }

    this.form.patchValue({
      seo_title: title,
      seo_description: description,
      seo_keywords: keywords,
      seo_author: name,
      seo_robots: v.seo_robots || 'index,follow',
      seo_canonical: canonical,
      seo_theme_color: v.seo_theme_color || '#E30613',
      seo_geo_region: v.seo_geo_region || 'IT-CT',
      seo_geo_placename: v.seo_geo_placename || city,
      seo_og_title: title,
      seo_og_description: description,
      seo_og_type: v.seo_og_type || 'restaurant.restaurant',
      seo_og_site_name: siteName,
      seo_og_locale: v.seo_og_locale || 'it_IT',
      seo_og_url: canonical,
      seo_og_image: ogImage,
      seo_og_image_alt: `${name} — ${city}`,
      seo_twitter_card: v.seo_twitter_card || 'summary_large_image',
      seo_twitter_title: title,
      seo_twitter_description: description,
      seo_twitter_image: ogImage || v.seo_twitter_image || '',
    });
    this.success = 'Campi SEO compilati dal profilo ristorante.';
    this.notify.success(this.success);
  }

  async generateRestaurantJsonLd(): Promise<void> {
    const existing = (this.form.controls.seo_jsonld.value || '').trim();
    if (existing) {
      const ok = await this.notify.confirm({
        title: 'Sostituire JSON-LD?',
        text: 'Lo schema attuale verrà sostituito con quello generato dal profilo ristorante.',
        confirmText: 'Sostituisci',
        icon: 'question',
      });
      if (!ok) {
        return;
      }
    }

    const v = this.form.getRawValue();
    const street = [v.street, v.postal_code, v.city, v.province].filter(Boolean).join(', ');
    const schema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Restaurant',
      name: v.restaurant_name || 'Che Pizza!',
      description: (v.seo_description || v.tagline || '').trim() || undefined,
      url: (v.seo_canonical || '').trim() || undefined,
      telephone: v.phone || undefined,
      email: v.email || undefined,
      image: (v.seo_og_image || '').trim() || undefined,
      servesCuisine: 'Pizza',
      address: {
        '@type': 'PostalAddress',
        streetAddress: v.street || undefined,
        addressLocality: v.city || undefined,
        addressRegion: v.province || undefined,
        postalCode: v.postal_code || undefined,
        addressCountry: 'IT',
      },
    };

    if (!street) {
      delete schema['address'];
    }

    // Drop undefined leaves for cleaner JSON
    const cleaned = JSON.parse(
      JSON.stringify(schema, (_k, val) => (val === undefined || val === '' ? undefined : val))
    );
    this.form.patchValue({ seo_jsonld: JSON.stringify(cleaned, null, 2) });
    this.success = 'Schema Restaurant generato dal profilo.';
  }

  syncElencomenuCatalog(): void {
    if (this.elencomenuSyncing) {
      return;
    }
    const slug = String(this.form.controls.elencomenu_slug.value || '').trim();
    if (!slug) {
      this.error = 'Inserisci lo slug attività elencomenu.';
      this.notify.error(this.error);
      return;
    }
    this.elencomenuSyncing = true;
    this.error = null;
    this.success = null;
    this.admin.syncElencomenuCatalog({ slug, save_slug: true }).subscribe({
      next: (stats) => {
        this.elencomenuSyncing = false;
        this.elencomenuLastSyncAt = new Date().toISOString();
        this.elencomenuLastStats = stats;
        this.elencomenuLastError = null;
        this.success = `Catalogo aggiornato: ${stats.products} prodotti, ${stats.categories} categorie, ${stats.supplements} supplementi.`;
        this.notify.success(this.success);
      },
      error: (err) => {
        this.elencomenuSyncing = false;
        this.error = extractErrorMessage(err, 'Sync elencomenu non riuscita.');
        this.elencomenuLastError = this.error;
        this.notify.error(this.error);
      },
    });
  }

  generateSeoFiles(which: 'sitemap' | 'robots' | 'both' = 'both'): void {
    if (this.seoGenerating) {
      return;
    }
    this.seoGenerating = which;
    this.error = null;
    this.admin.generateSeoFiles(which).subscribe({
      next: (res) => {
        this.seoGenerating = null;
        if (res.sitemap_url) {
          this.form.patchValue({ seo_sitemap_url: res.sitemap_url });
        }
        const parts: string[] = [];
        if (res.sitemap_url) {
          parts.push(`sitemap: ${res.sitemap_url}`);
        }
        if (res.robots_url) {
          parts.push(`robots: ${res.robots_url}`);
        }
        this.success = parts.length ? `File generati — ${parts.join(' · ')}` : 'File SEO generati.';
        this.notify.success(this.success);
        this.publicSettings.invalidate();
      },
      error: (err) => {
        this.seoGenerating = null;
        this.error = extractErrorMessage(err, 'Generazione file SEO non riuscita.');
        this.notify.error(this.error);
      },
    });
  }
}
