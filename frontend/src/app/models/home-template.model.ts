export interface HomeChromeLink {
  label: string;
  path: string;
  enabled?: boolean;
}

/** Custom row in footer contacts column (label + value + optional link). */
export interface HomeChromeContactRow {
  label: string;
  value: string;
  /** Optional link: tel:, mailto:, https://… */
  href?: string;
  enabled?: boolean;
}

export interface HomeChromeTopbar {
  show?: boolean;
  show_address?: boolean;
  show_email?: boolean;
  show_hours?: boolean;
  show_social?: boolean;
  show_follow?: boolean;
  hours_label?: string;
  follow_label?: string;
  address_text?: string;
  facebook_url?: string;
  instagram_url?: string;
  whatsapp_url?: string;
  phone_url?: string;
}

export interface HomeChromeNavbar {
  cta_label?: string;
  cta_link?: string;
  phone_subtitle?: string;
  search_placeholder?: string;
  show_search?: boolean;
  show_phone?: boolean;
  show_cart?: boolean;
  show_cta?: boolean;
  links?: HomeChromeLink[];
}

/** Footer widget column ids (order + visibility). */
export type FooterColumnId = 'brand' | 'quick_links' | 'account' | 'contacts' | 'order' | 'app';

export const DEFAULT_FOOTER_COLUMN_ORDER: FooterColumnId[] = [
  'brand',
  'quick_links',
  'account',
  'contacts',
  'order',
  'app',
];

export interface HomeChromeFooter {
  about_text?: string;
  collaborate_text?: string;
  /** Ordered list of column ids for drag-and-drop layout. */
  column_order?: FooterColumnId[];
  show_quick_links?: boolean;
  show_account?: boolean;
  /** Contacts column (address + hours from profile, or custom contact_rows). */
  show_address?: boolean;
  show_contacts?: boolean;
  /**
   * Custom contact rows (Telefono, Email, Indirizzo…).
   * When empty/absent, public footer falls back to profile address + opening hours.
   */
  contact_rows?: HomeChromeContactRow[];
  show_order?: boolean;
  show_social?: boolean;
  show_payment_cards?: boolean;
  /** URL/path of payment methods image in footer bottom bar. */
  payment_cards_image?: string;
  /** Display height in px for payment methods image (default 65). */
  payment_cards_image_height?: number;
  /**
   * Bottom footer HTML. Supports links and placeholders:
   * {year} {name} {legal_name} {vat} {ateco} {phone} {email} {address} {city}
   */
  copyright_html?: string;
  /** @deprecated Prefer copyright_html; still appended when copyright_html is empty. */
  copyright_extra?: string;
  quick_links_title?: string;
  account_title?: string;
  address_title?: string;
  order_title?: string;
  hours_title?: string;
  /** @deprecated Hours come from Impostazioni → Profilo (opening_hours). */
  hours_text?: string;
  order_subtitle?: string;
  support_title?: string;
  support_phone?: string;
  facebook_url?: string;
  instagram_url?: string;
  whatsapp_url?: string;
  phone_url?: string;
  show_app_download?: boolean;
  play_store_url?: string;
  apple_store_url?: string;
  app_download_label?: string;
  quick_links?: HomeChromeLink[];
  account_links?: HomeChromeLink[];
}

export interface HomeChrome {
  topbar?: HomeChromeTopbar;
  navbar?: HomeChromeNavbar;
  footer?: HomeChromeFooter;
}

export interface HomeNewsletterConfig {
  enabled?: boolean;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  button_label?: string;
  privacy_text?: string;
  success_message?: string;
  bg_image?: string | null;
}

export interface HomeSection {
  id: string;
  enabled?: boolean;
  sort?: number;
  label?: string;
  content?: Record<string, unknown>;
}

export interface HomeTemplate {
  version?: number;
  chrome?: HomeChrome;
  sections?: HomeSection[];
  newsletter?: HomeNewsletterConfig;
}

export interface NewsletterSubscribePayload {
  email: string;
  consent: boolean;
  source?: string;
}

export interface NewsletterSubscribeResult {
  email: string;
  created: boolean;
}
