import { Category } from './category.model';

export interface ProductImage {
  url?: string;
  id: number;
  product_id: number;
  path: string;
  alt: string | null;
  sort_order: number;
  is_primary: boolean;
}

export interface Allergen {
  id: number;
  name: string;
  code: string;
}

export interface Ingredient {
  id: number;
  name: string;
  pivot?: {
    is_removable?: boolean;
    is_default?: boolean;
  };
}

export interface ProductOption {
  id: number;
  product_option_group_id: number;
  name: string;
  price_delta: string | number;
  is_available: boolean;
  sort_order: number;
}

export interface ProductOptionGroup {
  id: number;
  product_id: number;
  name: string;
  min_select: number;
  max_select: number;
  is_required: boolean;
  sort_order: number;
  options?: ProductOption[];
}

export interface Product {
  id: number;
  category_id: number;
  name: string;
  slug: string;
  description: string | null;
  short_description: string | null;
  base_price: string | number;
  /** 0–90; when > 0, effective_price is discounted. */
  discount_percent?: number;
  /** Server-computed sale price after discount_percent. */
  effective_price?: string | number;
  is_available: boolean;
  is_featured: boolean;
  is_visible: boolean;
  sort_order: number;
  prep_minutes: number | null;
  category?: Pick<Category, 'id' | 'name' | 'slug'>;
  images?: ProductImage[];
  allergens?: Allergen[];
  ingredients?: Ingredient[];
  supplements?: Array<{
    id: number;
    name: string;
    price: string | number;
    is_active?: boolean;
    sort_order?: number;
  }>;
  option_groups?: ProductOptionGroup[];
}

export interface ProductListParams {
  category?: string;
  search?: string;
  featured?: boolean | 0 | 1;
  available?: boolean | 0 | 1;
  sort?: 'price_asc' | 'price_desc' | 'name' | 'featured';
  page?: number;
  per_page?: number;
}
