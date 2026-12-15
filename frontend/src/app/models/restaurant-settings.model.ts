export interface RestaurantAddress {
  street: string;
  city: string;
  province: string;
  postal_code: string;
  country: string;
}

export interface RestaurantInfo {
  name: string;
  tagline: string;
  address: RestaurantAddress;
  phone: string;
  email: string;
  vat_number?: string;
  /** Codice ATECO (usabile nel bottom footer via {ateco}). */
  ateco_code?: string;
  /** Ragione sociale / nome legale (usabile via {legal_name}). */
  legal_name?: string;
}

export interface OrderingSettings {
  delivery_enabled: boolean;
  pickup_enabled: boolean;
  min_order_amount: number;
  currency: string;
  tax_included: boolean;
}

export interface ContactSettings {
  whatsapp?: string;
  instagram?: string;
}

export interface OpeningHour {
  day_of_week: number;
  opens_at: string | null;
  closes_at: string | null;
  is_closed: boolean;
}

export interface DeliveryZone {
  id: number;
  name: string;
  type: string;
  postal_codes: string[];
  min_order_amount: string | number;
  delivery_fee: string | number;
}

export interface SettingsMap {
  restaurant?: RestaurantInfo;
  ordering?: OrderingSettings;
  contact?: ContactSettings;
  [key: string]: unknown;
}

export interface RestaurantSettingsPayload {
  settings: SettingsMap;
  opening_hours: OpeningHour[];
  delivery_zones: DeliveryZone[];
}
