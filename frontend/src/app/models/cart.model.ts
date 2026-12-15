export interface CartOptionSnapshot {
  id?: number;
  product_option_id?: number;
  name: string;
  price_delta: number | string;
}

export interface CartItemDto {
  id: number;
  product_id?: number;
  quantity: number;
  notes: string | null;
  unit_price: number | string;
  line_total: number | string;
  product?: {
    id: number;
    name: string;
    slug: string;
    is_available?: boolean;
    image?: { path?: string; url?: string; alt?: string | null } | null;
    category?: { id: number; name: string; slug: string } | null;
  };
  options?: CartOptionSnapshot[];
}

export interface CartDto {
  id: number;
  guest_token?: string | null;
  items: CartItemDto[];
  subtotal: number | string;
  discount_amount: number | string;
  delivery_fee?: number | string;
  total: number | string;
  warnings?: string[];
  coupon_code?: string | null;
}

export interface AddCartItemPayload {
  productId: number;
  name: string;
  slug?: string;
  quantity: number;
  notes?: string;
  optionIds?: number[];
  unitPriceHint?: number;
}
