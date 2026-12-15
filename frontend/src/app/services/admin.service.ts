import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse, PaginationMeta } from '../models';
import {
  AdminCoupon,
  AdminCustomer,
  AdminCustomerPayload,
  AdminDashboardStats,
  AdminDeliveryZone,
  AdminOrder,
  AdminOrderQueueItem,
  AdminSettingsPayload,
  AdminSupplement,
  CatalogLookupItem,
  Category,
  CategoryFormPayload,
  CouponFormPayload,
  Product,
  ProductFormPayload,
  SupplementFormPayload,
  ZoneFormPayload,
} from '../models/admin.model';
import { HomeTemplate, ProductImage, RoleStatsPayload } from '../models';

/** Active restaurant table with QR + optional floor-plan layout. */
export interface QrTableDto {
  id: number;
  number: number;
  label?: string | null;
  seats: number;
  pos_x: number | null;
  pos_y: number | null;
  token: string;
  qr_path?: string | null;
  qr_url?: string | null;
  menu_url: string;
  is_active: boolean;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  constructor(private readonly api: ApiService) {}

  getDashboard(): Observable<AdminDashboardStats> {
    return this.api.get<AdminDashboardStats>('/admin/dashboard').pipe(map((r) => r.data));
  }

  // —— Products ——
  getProducts(params?: Record<string, string | number | boolean | null | undefined>): Observable<ApiResponse<Product[]>> {
    return this.api.get<Product[]>('/admin/products', params);
  }

  getProduct(id: number): Observable<Product> {
    return this.api.get<Product>(`/admin/products/${id}`).pipe(map((r) => r.data));
  }

  createProduct(payload: ProductFormPayload): Observable<ApiResponse<Product>> {
    return this.api.post<Product>('/admin/products', payload);
  }

  updateProduct(id: number, payload: Partial<ProductFormPayload>): Observable<ApiResponse<Product>> {
    return this.api.put<Product>(`/admin/products/${id}`, payload);
  }

  deleteProduct(id: number): Observable<ApiResponse<unknown>> {
    return this.api.delete(`/admin/products/${id}`);
  }

  bulkDeleteProducts(ids: number[]): Observable<ApiResponse<unknown>> {
    return this.api.post('/admin/products/bulk-delete', { ids });
  }

  bulkDiscountProducts(ids: number[], discount_percent: number): Observable<{
    updated: number;
    discount_percent: number;
  }> {
    return this.api
      .post<{ updated: number; discount_percent: number }>('/admin/products/bulk-discount', {
        ids,
        discount_percent,
      })
      .pipe(map((r) => r.data));
  }

  toggleProductAvailability(id: number, is_available: boolean): Observable<Product> {
    return this.api.patch<Product>(`/admin/products/${id}`, { is_available }).pipe(map((r) => r.data));
  }

  uploadProductImage(
    productId: number,
    formData: FormData
  ): Observable<ProductImage> {
    return this.api
      .postForm<ProductImage>(`/admin/products/${productId}/images`, formData)
      .pipe(map((r) => r.data));
  }

  deleteProductImage(productId: number, imageId: number): Observable<unknown> {
    return this.api.delete(`/admin/products/${productId}/images/${imageId}`);
  }

  setPrimaryProductImage(productId: number, imageId: number): Observable<ProductImage> {
    return this.api
      .post<ProductImage>(`/admin/products/${productId}/images/${imageId}/primary`, {})
      .pipe(map((r) => r.data));
  }

  // —— Categories ——
  getCategories(params?: Record<string, string | number | boolean | null | undefined>): Observable<ApiResponse<Category[]>> {
    return this.api.get<Category[]>('/admin/categories', params);
  }

  getCategory(id: number): Observable<Category> {
    return this.api.get<Category>(`/admin/categories/${id}`).pipe(map((r) => r.data));
  }

  createCategory(payload: CategoryFormPayload): Observable<Category> {
    return this.api.post<Category>('/admin/categories', payload).pipe(map((r) => r.data));
  }

  updateCategory(id: number, payload: Partial<CategoryFormPayload>): Observable<Category> {
    return this.api.put<Category>(`/admin/categories/${id}`, payload).pipe(map((r) => r.data));
  }

  deleteCategory(id: number): Observable<unknown> {
    return this.api.delete(`/admin/categories/${id}`);
  }

  bulkDeleteCategories(ids: number[]): Observable<unknown> {
    return this.api.post('/admin/categories/bulk-delete', { ids });
  }

  // —— Orders ——
  getOrders(params?: Record<string, string | number | boolean | null | undefined>): Observable<ApiResponse<AdminOrder[]>> {
    return this.api.get<AdminOrder[]>('/admin/orders', params);
  }

  getOrdersQueue(scope?: 'kitchen' | 'delivery'): Observable<{ scope: string; orders: AdminOrderQueueItem[] }> {
    return this.api
      .get<{ scope: string; orders: AdminOrderQueueItem[] }>('/admin/orders/queue', {
        scope: scope || undefined,
      })
      .pipe(map((r) => r.data));
  }

  getOrder(id: number): Observable<AdminOrder> {
    return this.api.get<AdminOrder>(`/admin/orders/${id}`).pipe(map((r) => r.data));
  }

  updateOrderStatus(id: number, status: string, note?: string): Observable<AdminOrder> {
    return this.api
      .patch<AdminOrder>(`/admin/orders/${id}/status`, { status, note: note || undefined })
      .pipe(map((r) => r.data));
  }

  deleteOrder(id: number): Observable<unknown> {
    return this.api.delete(`/admin/orders/${id}`);
  }

  bulkDeleteOrders(ids: number[]): Observable<unknown> {
    return this.api.post('/admin/orders/bulk-delete', { ids });
  }

  importOrders(rows: Record<string, string>[]): Observable<{ created: number; updated: number; skipped: number }> {
    return this.api
      .post<{ created: number; updated: number; skipped: number }>('/admin/orders/import', { rows })
      .pipe(map((r) => r.data));
  }

  generateHtml(payload: {
    prompt: string;
    context?: string;
    current_html?: string;
  }): Observable<{ html: string }> {
    return this.api.post<{ html: string }>('/admin/openai/generate-html', payload).pipe(map((r) => r.data));
  }

  syncElencomenuCatalog(payload?: {
    slug?: string;
    save_slug?: boolean;
  }): Observable<{ categories: number; products: number; supplements: number; slug: string; source: string }> {
    return this.api
      .post<{ categories: number; products: number; supplements: number; slug: string; source: string }>(
        '/admin/elencomenu/sync',
        payload || {}
      )
      .pipe(map((r) => r.data));
  }

  // —— Customers ——
  getCustomers(params?: Record<string, string | number | boolean | null | undefined>): Observable<ApiResponse<AdminCustomer[]>> {
    return this.api.get<AdminCustomer[]>('/admin/customers', params);
  }

  getCustomer(id: number): Observable<AdminCustomer> {
    return this.api.get<AdminCustomer>(`/admin/customers/${id}`).pipe(map((r) => r.data));
  }

  updateCustomer(id: number, payload: Partial<AdminCustomerPayload>): Observable<AdminCustomer> {
    return this.api.put<AdminCustomer>(`/admin/customers/${id}`, payload).pipe(map((r) => r.data));
  }

  // —— Coupons ——
  getCoupons(params?: Record<string, string | number | boolean | null | undefined>): Observable<ApiResponse<AdminCoupon[]>> {
    return this.api.get<AdminCoupon[]>('/admin/coupons', params);
  }

  getCoupon(id: number): Observable<AdminCoupon> {
    return this.api.get<AdminCoupon>(`/admin/coupons/${id}`).pipe(map((r) => r.data));
  }

  createCoupon(payload: CouponFormPayload): Observable<AdminCoupon> {
    return this.api.post<AdminCoupon>('/admin/coupons', payload).pipe(map((r) => r.data));
  }

  updateCoupon(id: number, payload: Partial<CouponFormPayload>): Observable<AdminCoupon> {
    return this.api.put<AdminCoupon>(`/admin/coupons/${id}`, payload).pipe(map((r) => r.data));
  }

  deleteCoupon(id: number): Observable<unknown> {
    return this.api.delete(`/admin/coupons/${id}`);
  }

  bulkDeleteCoupons(ids: number[]): Observable<unknown> {
    return this.api.post('/admin/coupons/bulk-delete', { ids });
  }

  // —— Catalog lookups ——
  getIngredientLookup(): Observable<CatalogLookupItem[]> {
    return this.api.get<CatalogLookupItem[]>('/admin/ingredients').pipe(map((r) => r.data || []));
  }

  getAllergenLookup(): Observable<CatalogLookupItem[]> {
    return this.api.get<CatalogLookupItem[]>('/admin/allergens').pipe(map((r) => r.data || []));
  }

  // —— Supplements ——
  getSupplements(params?: Record<string, string | number | boolean | null | undefined>): Observable<ApiResponse<AdminSupplement[]>> {
    return this.api.get<AdminSupplement[]>('/admin/supplements', params);
  }

  getSupplement(id: number): Observable<AdminSupplement> {
    return this.api.get<AdminSupplement>(`/admin/supplements/${id}`).pipe(map((r) => r.data));
  }

  createSupplement(payload: SupplementFormPayload): Observable<AdminSupplement> {
    return this.api.post<AdminSupplement>('/admin/supplements', payload).pipe(map((r) => r.data));
  }

  updateSupplement(id: number, payload: Partial<SupplementFormPayload>): Observable<AdminSupplement> {
    return this.api.put<AdminSupplement>(`/admin/supplements/${id}`, payload).pipe(map((r) => r.data));
  }

  deleteSupplement(id: number): Observable<unknown> {
    return this.api.delete(`/admin/supplements/${id}`);
  }

  bulkDeleteSupplements(ids: number[]): Observable<unknown> {
    return this.api.post('/admin/supplements/bulk-delete', { ids });
  }

  // —— Delivery zones ——
  getZones(params?: Record<string, string | number | boolean | null | undefined>): Observable<ApiResponse<AdminDeliveryZone[]>> {
    return this.api.get<AdminDeliveryZone[]>('/admin/delivery-zones', params);
  }

  getZone(id: number): Observable<AdminDeliveryZone> {
    return this.api.get<AdminDeliveryZone>(`/admin/delivery-zones/${id}`).pipe(map((r) => r.data));
  }

  createZone(payload: ZoneFormPayload): Observable<AdminDeliveryZone> {
    return this.api.post<AdminDeliveryZone>('/admin/delivery-zones', payload).pipe(map((r) => r.data));
  }

  updateZone(id: number, payload: Partial<ZoneFormPayload>): Observable<AdminDeliveryZone> {
    return this.api.put<AdminDeliveryZone>(`/admin/delivery-zones/${id}`, payload).pipe(map((r) => r.data));
  }

  deleteZone(id: number): Observable<unknown> {
    return this.api.delete(`/admin/delivery-zones/${id}`);
  }

  bulkDeleteZones(ids: number[]): Observable<unknown> {
    return this.api.post('/admin/delivery-zones/bulk-delete', { ids });
  }

  // —— Settings ——
  getSettings(): Observable<AdminSettingsPayload> {
    return this.api.get<AdminSettingsPayload>('/admin/settings').pipe(map((r) => r.data));
  }

  updateSettings(payload: AdminSettingsPayload): Observable<AdminSettingsPayload> {
    return this.api.put<AdminSettingsPayload>('/admin/settings', payload).pipe(map((r) => r.data));
  }

  uploadBranding(slot: string, formData: FormData): Observable<{ slot: string; path: string; url: string }> {
    return this.api
      .postForm<{ slot: string; path: string; url: string }>(`/admin/settings/branding/${slot}`, formData)
      .pipe(map((r) => r.data));
  }

  generateSeoFiles(which: 'sitemap' | 'robots' | 'both' = 'both'): Observable<{
    sitemap_url?: string | null;
    robots_url?: string | null;
    sitemap_path?: string | null;
    robots_path?: string | null;
  }> {
    return this.api
      .post<{
        sitemap_url?: string | null;
        robots_url?: string | null;
        sitemap_path?: string | null;
        robots_path?: string | null;
      }>('/admin/settings/seo/generate', { which })
      .pipe(map((r) => r.data));
  }

  // —— QR & Tavoli ——
  getQrTables(): Observable<{
    menu_url: string;
    menu_qr_url: string;
    floor_plan_path?: string | null;
    floor_plan_url?: string | null;
    tables_count: number;
    tables: QrTableDto[];
  }> {
    return this.api
      .get<{
        menu_url: string;
        menu_qr_url: string;
        floor_plan_path?: string | null;
        floor_plan_url?: string | null;
        tables_count: number;
        tables: QrTableDto[];
      }>('/admin/qr-tables')
      .pipe(map((r) => r.data));
  }

  syncQrTables(tablesCount: number): Observable<{
    tables_count: number;
    tables: QrTableDto[];
  }> {
    return this.api
      .put<{ tables_count: number; tables: QrTableDto[] }>('/admin/qr-tables/sync', {
        tables_count: tablesCount,
      })
      .pipe(map((r) => r.data));
  }

  placeQrTable(payload: {
    pos_x: number;
    pos_y: number;
    seats?: number;
    label?: string | null;
  }): Observable<QrTableDto> {
    return this.api.post<QrTableDto>('/admin/qr-tables/tables', payload).pipe(map((r) => r.data));
  }

  updateQrTable(
    id: number,
    payload: Partial<{ seats: number; label: string | null; pos_x: number | null; pos_y: number | null }>
  ): Observable<QrTableDto> {
    return this.api
      .patch<QrTableDto>(`/admin/qr-tables/tables/${id}`, payload)
      .pipe(map((r) => r.data));
  }

  deactivateQrTable(id: number): Observable<{ id: number }> {
    return this.api.delete<{ id: number }>(`/admin/qr-tables/tables/${id}`).pipe(map((r) => r.data));
  }

  uploadQrFloorPlan(formData: FormData): Observable<{
    floor_plan_path?: string | null;
    floor_plan_url?: string | null;
  }> {
    return this.api
      .postForm<{ floor_plan_path?: string | null; floor_plan_url?: string | null }>(
        '/admin/qr-tables/floor-plan',
        formData
      )
      .pipe(map((r) => r.data));
  }

  deleteQrFloorPlan(): Observable<{ floor_plan_path: null; floor_plan_url: null }> {
    return this.api
      .delete<{ floor_plan_path: null; floor_plan_url: null }>('/admin/qr-tables/floor-plan')
      .pipe(map((r) => r.data));
  }

  downloadQrMenu(): Observable<Blob> {
    return this.api.getBlob('/admin/qr-tables/menu/download');
  }

  downloadQrTable(number: number): Observable<Blob> {
    return this.api.getBlob(`/admin/qr-tables/tables/${number}/download`);
  }

  downloadQrTablesZip(): Observable<Blob> {
    return this.api.getBlob('/admin/qr-tables/download-zip');
  }

  getStats(params?: { from?: string; to?: string }): Observable<RoleStatsPayload> {
    return this.api.get<RoleStatsPayload>('/admin/stats', params).pipe(map((r) => r.data));
  }

  // —— Prenotazioni ——
  getReservations(params?: {
    status?: string;
    from?: string;
    to?: string;
  }): Observable<import('./reservation.service').ReservationDto[]> {
    return this.api
      .get<import('./reservation.service').ReservationDto[]>('/admin/reservations', params)
      .pipe(map((r) => r.data));
  }

  updateReservation(
    id: number,
    payload: Partial<{
      status: string;
      admin_notes: string | null;
      table_id: number | null;
      guests: number;
    }>
  ): Observable<import('./reservation.service').ReservationDto> {
    return this.api
      .patch<import('./reservation.service').ReservationDto>(`/admin/reservations/${id}`, payload)
      .pipe(map((r) => r.data));
  }

  deleteReservation(id: number): Observable<unknown> {
    return this.api.delete(`/admin/reservations/${id}`);
  }

  // —— Home template CMS ——
  getHomeTemplate(): Observable<HomeTemplate> {
    return this.api.get<HomeTemplate>('/admin/home-template').pipe(map((r) => r.data));
  }

  updateHomeTemplate(payload: HomeTemplate): Observable<HomeTemplate> {
    return this.api.put<HomeTemplate>('/admin/home-template', payload).pipe(map((r) => r.data));
  }

  uploadHomeTemplateImage(formData: FormData): Observable<{ slot: string; path: string; url: string }> {
    return this.api
      .postForm<{ slot: string; path: string; url: string }>('/admin/home-template/upload', formData)
      .pipe(map((r) => r.data));
  }

  resetHomeTemplate(): Observable<HomeTemplate> {
    return this.api.post<HomeTemplate>('/admin/home-template/reset', {}).pipe(map((r) => r.data));
  }

  // —— Panel users ——
  getUsers(params?: Record<string, string | number | boolean | null | undefined>): Observable<AdminPanelUser[]> {
    return this.api.get<AdminPanelUser[]>('/admin/users', params).pipe(map((r) => r.data));
  }

  getUser(id: number): Observable<AdminPanelUser> {
    return this.api.get<AdminPanelUser>(`/admin/users/${id}`).pipe(map((r) => r.data));
  }

  createUser(payload: AdminUserPayload): Observable<AdminPanelUser> {
    return this.api.post<AdminPanelUser>('/admin/users', payload).pipe(map((r) => r.data));
  }

  updateUser(id: number, payload: Partial<AdminUserPayload>): Observable<AdminPanelUser> {
    return this.api.put<AdminPanelUser>(`/admin/users/${id}`, payload).pipe(map((r) => r.data));
  }

  deleteUser(id: number): Observable<unknown> {
    return this.api.delete(`/admin/users/${id}`);
  }

  bulkDeleteUsers(ids: number[]): Observable<unknown> {
    return this.api.post('/admin/users/bulk-delete', { ids });
  }

  // —— Gallery ——
  getGallery(): Observable<AdminGalleryItem[]> {
    return this.api.get<AdminGalleryItem[]>('/admin/gallery').pipe(map((r) => r.data));
  }

  uploadGalleryImage(formData: FormData): Observable<AdminGalleryItem> {
    return this.api.postForm<AdminGalleryItem>('/admin/gallery', formData).pipe(map((r) => r.data));
  }

  updateGalleryItem(id: number, payload: Partial<AdminGalleryItem>): Observable<AdminGalleryItem> {
    return this.api.put<AdminGalleryItem>(`/admin/gallery/${id}`, payload).pipe(map((r) => r.data));
  }

  deleteGalleryItem(id: number): Observable<unknown> {
    return this.api.delete(`/admin/gallery/${id}`);
  }

  bulkDeleteGallery(ids: number[]): Observable<unknown> {
    return this.api.post('/admin/gallery/bulk-delete', { ids });
  }

  paginationMeta(res: ApiResponse<unknown>): PaginationMeta | null {
    const meta = res.meta;
    if (meta && typeof meta === 'object' && 'current_page' in meta) {
      return meta as PaginationMeta;
    }
    return null;
  }
}

export interface AdminPanelUser {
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
  orders_count?: number;
  created_at?: string;
}

export interface AdminUserPayload {
  name?: string;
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
  password?: string;
  password_confirmation?: string;
}

export interface AdminGalleryItem {
  id: number;
  title?: string | null;
  alt?: string | null;
  path: string;
  url: string;
  sort_order: number;
  is_visible: boolean;
  created_at?: string;
}
