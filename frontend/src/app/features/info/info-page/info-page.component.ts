import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { OpeningHour, Product, RestaurantInfo } from '../../../models';
import { ContactService } from '../../../services/contact.service';
import { ProductService } from '../../../services/product.service';
import { RecaptchaService } from '../../../services/recaptcha.service';
import { RestaurantSettingsService } from '../../../services/restaurant-settings.service';
import { formatOpeningHoursWeek } from '../../../utils/opening-hours';
import { resolveMediaUrl } from '../../../utils/media-url';

const PAGE_KEY_MAP: Record<string, string> = {
  'chi-siamo': 'chi_siamo',
  offerte: 'offerte',
  contatti: 'contatti',
  faq: 'faq',
};

const FALLBACKS: Record<string, { title: string; body: string }> = {
  'chi-siamo': {
    title: 'Chi siamo',
    body: 'Che Pizza nasce dalla tradizione: impasto curato, forno e ingredienti selezionati a Catania, in Via Padova.',
  },
  offerte: {
    title: 'Offerte',
    body: 'Scopri le promozioni e i prodotti in evidenza. Ordina online per asporto o delivery a Catania.',
  },
  contatti: {
    title: 'Contatti',
    body: 'Scrivici o chiamaci: siamo in Via Padova a Catania.',
  },
  faq: {
    title: 'FAQ',
    body:
      '<h3>Come ordino?</h3><p>Dal <a href="/menu">menu online</a> aggiungi i prodotti al carrello e completa il checkout (asporto o delivery).</p>' +
      '<h3>Quali zone coprite in delivery?</h3><p>Consegniamo nelle zone indicate in <a href="/delivery">Delivery</a>. In checkout verifichi subito se il CAP è coperto.</p>' +
      '<h3>Posso prenotare un tavolo?</h3><p>Sì, dalla pagina <a href="/prenota">Prenota</a>: scegli data, fascia 19–21 o 21–23 e il tavolo sulla cartina.</p>' +
      '<h3>Come gestite allergeni e intolleranze?</h3><p>Gli allergeni sono indicati sulle schede prodotto. Per esigenze particolari usa le note ordine o chiamaci.</p>' +
      '<h3>Quali pagamenti accettate?</h3><p>Contanti al ritiro/consegna e, se abilitato, pagamento online con carta via Stripe.</p>',
  },
  privacy: {
    title: 'Informativa privacy',
    body:
      '<p>Titolare del trattamento: <strong>Che Pizza!</strong>, Via Padova 108/110, Catania — email <a href="mailto:info@chepizzact.it">info@chepizzact.it</a>.</p>' +
      '<h3>Dati raccolti</h3><p>Dati di contatto (nome, email, telefono), dati di consegna, dettagli ordine, preferiti e, se acconsenti, dati di navigazione/cookie analitici.</p>' +
      '<h3>Finalità e basi giuridiche</h3><ul><li>Esecuzione del contratto (ordini, prenotazioni, assistenza)</li><li>Obblighi di legge (fiscali/contabili)</li><li>Legittimo interesse (sicurezza, prevenzione abusi)</li><li>Consenso (marketing, cookie non essenziali)</li></ul>' +
      '<h3>Conservazione</h3><p>I dati degli ordini sono conservati per i termini di legge; i dati di marketing fino a revoca del consenso.</p>' +
      '<h3>Diritti</h3><p>Puoi chiedere accesso, rettifica, cancellazione, limitazione, portabilità e opposizione scrivendo a info@chepizzact.it. Hai diritto di reclamo al Garante Privacy.</p>' +
      '<p>Ultimo aggiornamento: ottobre 2026.</p>',
  },
  'cookie-policy': {
    title: 'Informativa cookie',
    body:
      '<p>Questo sito usa cookie tecnici necessari al funzionamento (carrello, sessione, preferenze lingua, consenso) e, solo con il tuo consenso, cookie di misurazione/marketing.</p>' +
      '<h3>Come gestire i cookie</h3><p>Puoi accettare, rifiutare o modificare la scelta dal banner cookie. Puoi anche cancellare i cookie dalle impostazioni del browser.</p>' +
      '<h3>Terze parti</h3><p>Possono essere coinvolti servizi come Google (font, mappe/recensioni, reCAPTCHA, Translation), Stripe (pagamenti) e WhatsApp (widget). Consulta le loro informative.</p>' +
      '<p>Per dettagli sul trattamento vedi la <a href="/privacy">Privacy policy</a>.</p>',
  },
  'termini-e-condizioni': {
    title: 'Termini e condizioni',
    body:
      '<p>Ordinando su chepizzact.com accetti le presenti condizioni di vendita per asporto e delivery a Catania.</p>' +
      '<h3>Ordini</h3><p>L’ordine è vincolante dopo la conferma. Prezzi IVA inclusa salvo diversa indicazione. Disponibilità prodotti e orari possono variare.</p>' +
      '<h3>Consegna e ritiro</h3><p>I tempi indicati sono stimati. Per il delivery serve un indirizzo nella zona coperta. In caso di ritardi o problemi ti contatteremo al telefono indicato.</p>' +
      '<h3>Pagamenti e recesso</h3><p>Paghi con i metodi abilitati in checkout. Per prodotti alimentari pronti non si applica il recesso online tipico dell’e-commerce; per segnalazioni contattaci subito.</p>' +
      '<h3>Responsabilità</h3><p>Segnala allergeni e esigenze speciali nelle note. Non rispondiamo di usi impropri del servizio o di dati di contatto errati forniti dal cliente.</p>',
  },
  delivery: {
    title: 'Delivery',
    body:
      '<p>Consegniamo a Catania nelle zone coperte configurate dal ristorante. In checkout inserisci CAP e indirizzo: il sistema verifica subito se sei in zona e calcola l’eventuale costo consegna.</p>' +
      '<p>Orari tipici serali (verifica sempre gli slot disponibili in checkout). Per asporto puoi ritirare in Via Padova 108/110.</p>' +
      '<p>Ordina dal <a href="/menu">menu</a> oppure chiamaci / scrivici su WhatsApp.</p>',
  },
  account: {
    title: 'Area account',
    body: 'L’area personale sarà disponibile a breve. Accedi dalla pagina login per autenticarti.',
  },
};

@Component({
  selector: 'app-info-page',
  templateUrl: './info-page.component.html',
  styleUrls: ['./info-page.component.scss'],
})
export class InfoPageComponent implements OnInit {
  title = 'Informazioni';
  body = 'Contenuto in aggiornamento.';
  bodyHtml: SafeHtml | null = null;
  pageKey = '';
  restaurant: RestaurantInfo | null = null;
  hoursLines: string[] = [];
  phone = '';
  email = '';
  whatsappUrl = 'https://wa.me/393425519833';
  mapEmbedUrl: SafeResourceUrl | null = null;
  showMap = true;
  showForm = true;
  featuredProducts: Product[] = [];
  aboutImage = '';
  loadingFeatured = false;

  contactSubmitting = false;
  contactDone = false;
  contactError: string | null = null;
  recaptchaEnabled = false;
  /** Slug for /pagina/:slug custom CMS pages */
  customSlug = '';
  pageMissing = false;

  readonly contactForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    subject: [''],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(5000)]],
    privacy: [false, [Validators.requiredTrue]],
  });

  constructor(
    private readonly route: ActivatedRoute,
    private readonly settings: RestaurantSettingsService,
    private readonly products: ProductService,
    private readonly sanitizer: DomSanitizer,
    private readonly fb: FormBuilder,
    private readonly contact: ContactService,
    private readonly recaptcha: RecaptchaService
  ) {}

  get isChiSiamo(): boolean {
    return this.pageKey === 'chi-siamo';
  }

  get isOfferte(): boolean {
    return this.pageKey === 'offerte';
  }

  get isContatti(): boolean {
    return this.pageKey === 'contatti';
  }

  ngOnInit(): void {
    const dataKey =
      (this.route.snapshot.data['pageKey'] as string) ||
      (this.route.parent?.snapshot.data['pageKey'] as string) ||
      '';
    const pathKey =
      this.route.snapshot.url[0]?.path ||
      this.route.parent?.snapshot.url[0]?.path ||
      '';

    const slugParam =
      this.route.snapshot.paramMap.get('slug') ||
      this.route.parent?.snapshot.paramMap.get('slug') ||
      '';

    if (dataKey === 'custom' || (slugParam && pathKey !== slugParam && !FALLBACKS[pathKey])) {
      this.customSlug = slugParam || pathKey;
      this.pageKey = this.customSlug || 'custom';
    } else {
      this.pageKey = dataKey || pathKey || '';
    }

    const fallback = FALLBACKS[this.pageKey];
    if (fallback) {
      this.applyCms(fallback.title, fallback.body);
    } else if (this.route.snapshot.data['title'] || this.route.parent?.snapshot.data['title']) {
      this.title = (this.route.snapshot.data['title'] ||
        this.route.parent?.snapshot.data['title']) as string;
    }

    if (this.isOfferte) {
      this.loadingFeatured = true;
      this.products.list({ featured: true, available: true, per_page: 8 }).subscribe({
        next: (res) => {
          this.featuredProducts = res.items || [];
          this.loadingFeatured = false;
        },
        error: () => {
          this.loadingFeatured = false;
        },
      });
    }

    if (this.isContatti) {
      void this.recaptcha.ensureConfigured().then(() => {
        this.recaptchaEnabled = this.recaptcha.isEnabled();
      });
    }

    this.settings.get().subscribe({
      next: (payload) => {
        const settings = (payload.settings || {}) as Record<string, unknown>;
        this.restaurant = (settings['restaurant'] as RestaurantInfo) || null;
        this.hoursLines = formatOpeningHoursWeek(payload.opening_hours as OpeningHour[]);
        this.email = this.restaurant?.email || '';

        const contact = (settings['contact'] || {}) as Record<string, string>;
        const waDigits = String(contact['whatsapp'] || '393425519833').replace(/\D+/g, '');
        if (waDigits) {
          this.whatsappUrl = `https://wa.me/${waDigits}`;
        }
        // Unifica il numero pubblico sul cellulare WhatsApp (coerente con header/footer).
        this.phone = waDigits
          ? (waDigits.startsWith('39') ? `+${waDigits}` : `+39${waDigits}`)
          : this.restaurant?.phone || '';

        const home = settings['home_template'] as
          | { sections?: Array<{ id: string; content?: Record<string, unknown> }> }
          | undefined;
        const about = home?.sections?.find((s) => s.id === 'about');
        const img = about?.content?.['image_main'];
        if (typeof img === 'string' && img.trim()) {
          this.aboutImage = resolveMediaUrl(img) || img;
        }

        const pages = (settings['pages'] || {}) as Record<string, Record<string, unknown>>;
        const cmsKey = PAGE_KEY_MAP[this.pageKey];
        if (cmsKey && pages[cmsKey]) {
          this.applyCms(
            pages[cmsKey]['title'] as string | undefined,
            pages[cmsKey]['body'] as string | undefined
          );
          if (this.isContatti) {
            if (typeof pages[cmsKey]['show_map'] === 'boolean') {
              this.showMap = pages[cmsKey]['show_map'] as boolean;
            }
            if (typeof pages[cmsKey]['show_form'] === 'boolean') {
              this.showForm = pages[cmsKey]['show_form'] as boolean;
            }
          }
        } else if (this.customSlug) {
          const entry =
            pages[this.customSlug] ||
            pages[this.customSlug.replace(/-/g, '_')] ||
            null;
          if (entry && entry['enabled'] !== false) {
            this.applyCms(entry['title'] as string | undefined, entry['body'] as string | undefined);
          } else {
            this.pageMissing = true;
            this.title = 'Pagina non trovata';
            this.body = 'La pagina richiesta non esiste o non è pubblicata.';
            this.bodyHtml = null;
          }
        }

        const gdpr = settings['gdpr'] as Record<string, string> | undefined;
        if (gdpr) {
          const usable = (raw?: string) => {
            const t = (raw || '').replace(/<[^>]+>/g, '').trim().toLowerCase();
            if (!t || t.length < 40) {
              return false;
            }
            return !/(contenuto non esiste|in aggiornamento|in preparazione|lorem ipsum)/i.test(t);
          };
          if (this.pageKey === 'privacy' && usable(gdpr['privacy_body'])) {
            this.applyCms(gdpr['privacy_title'], gdpr['privacy_body']);
          } else if (this.pageKey === 'cookie-policy' && usable(gdpr['cookie_body'])) {
            this.applyCms(gdpr['cookie_title'], gdpr['cookie_body']);
          } else if (this.pageKey === 'termini-e-condizioni' && usable(gdpr['terms_body'])) {
            this.applyCms(gdpr['terms_title'], gdpr['terms_body']);
          }
        }

        if (this.isContatti && this.showMap) {
          const map = (settings['map'] || {}) as { lat?: number; lng?: number; zoom?: number };
          const lat = Number(map.lat ?? 37.5079);
          const lng = Number(map.lng ?? 15.083);
          const zoom = Number(map.zoom ?? 16);
          const bboxPad = 0.01;
          const url =
            `https://www.openstreetmap.org/export/embed.html?bbox=${lng - bboxPad}%2C${lat - bboxPad}%2C${lng + bboxPad}%2C${lat + bboxPad}` +
            `&layer=mapnik&marker=${lat}%2C${lng}#map=${zoom}/${lat}/${lng}`;
          this.mapEmbedUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
        }
      },
    });
  }

  phoneHref(): string {
    return 'tel:' + (this.phone || '').replace(/\s+/g, '');
  }

  submitContact(): void {
    if (this.contactSubmitting || this.contactDone) {
      return;
    }
    if (this.contactForm.invalid) {
      this.contactForm.markAllAsTouched();
      return;
    }

    this.contactSubmitting = true;
    this.contactError = null;
    const v = this.contactForm.getRawValue();

    void (async () => {
      try {
        const token = await this.recaptcha.execute('contact');
        this.contact
          .send({
            name: v.name.trim(),
            email: v.email.trim(),
            phone: v.phone.trim() || undefined,
            subject: v.subject.trim() || undefined,
            message: v.message.trim(),
            privacy: true,
            recaptcha_token: token,
          })
          .subscribe({
            next: () => {
              this.contactSubmitting = false;
              this.contactDone = true;
              this.contactForm.reset({
                name: '',
                email: '',
                phone: '',
                subject: '',
                message: '',
                privacy: false,
              });
            },
            error: (err) => {
              this.contactSubmitting = false;
              this.contactError =
                err?.error?.errors?.recaptcha_token?.[0] ||
                err?.error?.errors?.email?.[0] ||
                err?.error?.errors?.message?.[0] ||
                err?.error?.message ||
                'Invio non riuscito. Riprova.';
            },
          });
      } catch {
        this.contactSubmitting = false;
        this.contactError = 'Verifica anti-bot non riuscita. Ricarica e riprova.';
      }
    })();
  }

  private applyCms(title?: string, body?: string): void {
    if (title?.trim()) {
      this.title = title.trim();
    }
    const raw = (body || '').trim();
    if (!raw) {
      return;
    }
    if (/<[a-z][\s\S]*>/i.test(raw)) {
      this.bodyHtml = this.sanitizer.bypassSecurityTrustHtml(raw);
      this.body = '';
    } else {
      this.body = raw;
      this.bodyHtml = null;
    }
  }
}
