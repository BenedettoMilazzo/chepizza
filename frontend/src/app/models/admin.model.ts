import { Category } from './category.model';
import { Product } from './product.model';
import { User } from './user.model';
import { OpeningHour, SettingsMap } from './restaurant-settings.model';

export type OrderStatusValue =
  | 'pending_payment'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled'
  | 'failed_payment';

export type AdminDashboardView = 'admin' | 'kitchen' | 'delivery';

export interface AdminOrderQueueItem {
  id: number;
  number: string;
  status: string;
  fulfillment_method: string;
  table_number?: number | null;
  guest_name?: string | null;
  guest_phone?: string | null;
  address_line?: string | null;
  customer_notes?: string | null;
  total?: string | number;
  created_at?: string;
  items?: Array<{ product_name: string; quantity: number }>;
  allowed_next_statuses?: string[];
}

export interface AdminDashboardStats {
  role?: string;
  view?: AdminDashboardView;
  /** Role dashboards (kitchen / delivery) */
  kpis?: Record<string, number | string | null | undefined>;
  queue?: AdminOrderQueueItem[];
  note?: string | null;
  orders_today?: number;
  orders_total?: number;
  orders_pending?: number;
  revenue_today?: number | string;
  revenue_month?: number | string;
  products_count?: number;
  products_active?: number;
  supplements_count?: number;
  supplements_active?: number;
  customers_count?: number;
  open_orders?: number;
  preparing?: number;
  completed_today?: number;
  panel_users_count?: number;
  average_order_value?: number | string;
  by_status?: Record<string, number>;
  status_breakdown?: Array<{ status: string; count: number }>;
  fulfillment_breakdown?: { delivery?: number; pickup?: number };
  top_products?: Array<{ product_name: string; qty: number; revenue: string | number }>;
  recent_orders?: AdminOrder[];
  sales_by_day?: Array<{ date: string; total: number | string; count?: number }>;
}

export interface AdminOrder {
  id: number;
  number: string;
  status: OrderStatusValue | string;
  payment_status: string;
  fulfillment_method: string;
  payment_method?: string;
  subtotal: number | string;
  discount_amount?: number | string;
  delivery_fee?: number | string;
  total: number | string;
  guest_name?: string | null;
  guest_email?: string | null;
  guest_phone?: string | null;
  customer_notes?: string | null;
  scheduled_for?: string | null;
  confirmed_at?: string | null;
  cancelled_at?: string | null;
  created_at?: string;
  updated_at?: string;
  address_snapshot?: Record<string, string> | null;
  user?: Pick<User, 'id' | 'name' | 'email' | 'phone'> | null;
  items?: AdminOrderItem[];
  status_history?: AdminOrderStatusHistory[];
  allowed_next_statuses?: string[];
  delivery_zone?: { id: number; name: string } | null;
}

export interface AdminOrderItem {
  id?: number;
  product_id?: number;
  product_name: string;
  product_image?: { path?: string; url?: string; alt?: string | null } | null;
  quantity: number;
  unit_price: number | string;
  line_total: number | string;
  notes?: string | null;
  options?: Array<{ name: string; price_delta: number | string }>;
}

export interface AdminOrderStatusHistory {
  id?: number;
  from_status: string | null;
  to_status: string;
  note?: string | null;
  created_at?: string;
  user?: Pick<User, 'id' | 'name'> | null;
}

export interface AdminCoupon {
  id: number;
  code: string;
  name: string;
  type: 'percent' | 'fixed' | string;
  value: number | string;
  min_order_amount?: number | string | null;
  max_uses?: number | null;
  max_uses_per_user?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AdminSupplement {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  price: number | string;
  is_active: boolean;
  sort_order: number;
  external_id?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface AdminDeliveryZone {
  id: number;
  name: string;
  type: string;
  postal_codes: string[];
  min_order_amount: number | string;
  delivery_fee: number | string;
  is_active: boolean;
  sort_order: number;
}

export interface AdminCustomerAddress {
  id: number;
  label?: string | null;
  recipient_name?: string | null;
  phone?: string | null;
  street?: string | null;
  street_number?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  notes?: string | null;
  is_default?: boolean;
}

export interface AdminCustomer {
  id: number;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  email: string;
  phone?: string | null;
  phone_mobile?: string | null;
  codice_fiscale?: string | null;
  date_of_birth?: string | null;
  company_name?: string | null;
  vat_number?: string | null;
  pec?: string | null;
  sdi_code?: string | null;
  marketing_opt_in?: boolean;
  notes?: string | null;
  role: string;
  role_label?: string;
  created_at?: string;
  orders_count?: number;
  orders?: AdminOrder[];
  addresses?: AdminCustomerAddress[];
}

export interface AdminCustomerPayload {
  name?: string;
  first_name?: string | null;
  last_name?: string | null;
  email?: string;
  phone?: string | null;
  phone_mobile?: string | null;
  codice_fiscale?: string | null;
  date_of_birth?: string | null;
  company_name?: string | null;
  vat_number?: string | null;
  pec?: string | null;
  sdi_code?: string | null;
  marketing_opt_in?: boolean;
  notes?: string | null;
}

export interface AdminSettingsPayload {
  settings: SettingsMap;
  opening_hours?: OpeningHour[];
}

export interface CategoryFormPayload {
  name: string;
  slug?: string;
  description?: string | null;
  sort_order?: number;
  is_active?: boolean;
  parent_id?: number | null;
  image_path?: string | null;
}

export interface ProductFormPayload {
  name: string;
  slug?: string;
  category_id: number;
  description?: string | null;
  short_description?: string | null;
  base_price: number | string;
  discount_percent?: number;
  is_available?: boolean;
  is_featured?: boolean;
  is_visible?: boolean;
  sort_order?: number;
  prep_minutes?: number | null;
  supplement_ids?: number[];
  allergen_ids?: number[];
  ingredient_ids?: number[];
}

export interface CatalogLookupItem {
  id: number;
  name: string;
  code?: string;
  is_active?: boolean;
  price?: number | string;
}

export interface CouponFormPayload {
  code: string;
  name: string;
  type: 'percent' | 'fixed';
  value: number | string;
  min_order_amount?: number | string | null;
  max_uses?: number | null;
  max_uses_per_user?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active?: boolean;
}

export interface SupplementFormPayload {
  name: string;
  slug?: string;
  description?: string | null;
  price: number | string;
  is_active?: boolean;
  sort_order?: number;
}

export interface ZoneFormPayload {
  name: string;
  type?: string;
  postal_codes: string[];
  min_order_amount: number | string;
  delivery_fee: number | string;
  is_active?: boolean;
  sort_order?: number;
}

export type { Category, Product, User };
