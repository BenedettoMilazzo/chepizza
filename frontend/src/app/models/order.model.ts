export type FulfillmentMethod = 'delivery' | 'pickup';
export type PaymentMethod = 'cash_on_delivery' | 'pay_on_pickup' | 'stripe';

export interface DeliveryZoneDto {
  id: number;
  name: string;
  min_order_amount: number | string;
  delivery_fee: number | string;
  postal_codes?: string[];
}

export interface AddressCheckResult {
  serviceable: boolean;
  zone?: DeliveryZoneDto | null;
  delivery_fee?: number | string;
  min_order_amount?: number | string;
  message?: string | null;
}

export interface AvailabilitySlot {
  starts_at: string;
  ends_at: string;
  label?: string;
  capacity_left?: number;
}

export interface CheckoutPayload {
  fulfillment_method: FulfillmentMethod;
  payment_method: PaymentMethod;
  guest_name?: string;
  guest_email?: string;
  guest_phone?: string;
  customer_notes?: string;
  table_number?: number | null;
  scheduled_for?: string | null;
  address?: {
    street: string;
    civic?: string;
    city: string;
    province?: string;
    postal_code: string;
    notes?: string;
  } | null;
  coupon_code?: string | null;
  accept_terms?: boolean;
  idempotency_key: string;
}

export interface OrderSummary {
  id: number;
  number: string;
  status: string;
  payment_status: string;
  fulfillment_method: FulfillmentMethod;
  payment_method?: PaymentMethod | string;
  subtotal: number | string;
  discount_amount: number | string;
  delivery_fee: number | string;
  total: number | string;
  guest_name?: string | null;
  guest_email?: string | null;
  guest_phone?: string | null;
  scheduled_for?: string | null;
  address_snapshot?: Record<string, string> | null;
  address?: Record<string, string> | null;
  items?: Array<{
    product_name: string;
    quantity: number;
    unit_price: number | string;
    line_total: number | string;
    options?: Array<{ name: string; price_delta: number | string }>;
    notes?: string | null;
  }>;
  confirmation_token?: string;
  access_token?: string;
  checkout_url?: string | null;
}

export interface CreateOrderResponse {
  order: OrderSummary;
  checkout_url?: string | null;
  confirmation_token?: string;
}
