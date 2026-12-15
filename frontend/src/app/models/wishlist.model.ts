export interface WishlistProductImage {
  path?: string | null;
  url?: string | null;
  alt?: string | null;
}

export interface WishlistProductCategory {
  id: number;
  name: string;
  slug: string;
}

export interface WishlistProduct {
  id: number;
  name: string;
  slug: string;
  base_price: string | number;
  is_available: boolean;
  is_visible: boolean;
  short_description?: string | null;
  image?: WishlistProductImage | null;
  category?: WishlistProductCategory | null;
}

export interface WishlistItemDto {
  product_id: number;
  added_at?: string | null;
  product: WishlistProduct;
}

export interface WishlistDto {
  items: WishlistItemDto[];
  count: number;
}
