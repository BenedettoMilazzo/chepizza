export type SitePageStore = 'pages' | 'gdpr';

export interface SitePageMeta {
  /** URL / admin slug (hyphenated) */
  slug: string;
  label: string;
  previewPath: string;
  store: SitePageStore;
  /** Key inside settings.pages or field prefix for gdpr */
  storageKey: string;
  system: boolean;
  /** Contatti extras */
  hasMapForm?: boolean;
  gdprTitleField?: string;
  gdprBodyField?: string;
  /** Prefill when settings entry is missing/empty */
  defaultTitle?: string;
  defaultBody?: string;
}

export const SYSTEM_SITE_PAGES: SitePageMeta[] = [
  {
    slug: 'chi-siamo',
    label: 'Chi Siamo',
    previewPath: '/chi-siamo',
    store: 'pages',
    storageKey: 'chi_siamo',
    system: true,
  },
  {
    slug: 'offerte',
    label: 'Offerte',
    previewPath: '/offerte',
    store: 'pages',
    storageKey: 'offerte',
    system: true,
  },
  {
    slug: 'contatti',
    label: 'Contatti',
    previewPath: '/contatti',
    store: 'pages',
    storageKey: 'contatti',
    system: true,
    hasMapForm: true,
  },
  {
    slug: 'faq',
    label: 'FAQ',
    previewPath: '/faq',
    store: 'pages',
    storageKey: 'faq',
    system: true,
    defaultTitle: 'FAQ',
    defaultBody:
      '<h3>Come ordino?</h3><p>Dal <a href="/menu">menu online</a> aggiungi i prodotti al carrello e completa il checkout (asporto o delivery).</p>' +
      '<h3>Quali zone coprite in delivery?</h3><p>Consegniamo nelle zone indicate in <a href="/delivery">Delivery</a>. In checkout verifichi subito se il CAP è coperto.</p>' +
      '<h3>Posso prenotare un tavolo?</h3><p>Sì, dalla pagina <a href="/prenota">Prenota</a>: scegli data, fascia 19–21 o 21–23 e il tavolo sulla cartina.</p>' +
      '<h3>Come gestite allergeni e intolleranze?</h3><p>Gli allergeni sono indicati sulle schede prodotto. Per esigenze particolari usa le note ordine o chiamaci.</p>' +
      '<h3>Quali pagamenti accettate?</h3><p>Contanti al ritiro/consegna e, se abilitato, pagamento online con carta via Stripe.</p>',
  },
  {
    slug: 'privacy',
    label: 'Privacy policy',
    previewPath: '/privacy',
    store: 'gdpr',
    storageKey: 'privacy',
    system: true,
    gdprTitleField: 'privacy_title',
    gdprBodyField: 'privacy_body',
  },
  {
    slug: 'cookie-policy',
    label: 'Cookie policy',
    previewPath: '/cookie-policy',
    store: 'gdpr',
    storageKey: 'cookie',
    system: true,
    gdprTitleField: 'cookie_title',
    gdprBodyField: 'cookie_body',
  },
  {
    slug: 'termini-e-condizioni',
    label: 'Termini e Condizioni',
    previewPath: '/termini-e-condizioni',
    store: 'gdpr',
    storageKey: 'terms',
    system: true,
    gdprTitleField: 'terms_title',
    gdprBodyField: 'terms_body',
  },
];

export function findSystemPage(slug: string): SitePageMeta | undefined {
  return SYSTEM_SITE_PAGES.find((p) => p.slug === slug);
}

export function slugifyPageTitle(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
