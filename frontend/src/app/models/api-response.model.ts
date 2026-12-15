export interface ApiResponse<T> {
  data: T;
  meta: Record<string, unknown> | PaginationMeta | null;
  message: string | null;
  errors: Record<string, string[]> | string[] | null;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}
