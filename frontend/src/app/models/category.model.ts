export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image_path: string | null;
  sort_order: number;
  is_active?: boolean;
  parent_id: number | null;
  children?: Category[];
}
