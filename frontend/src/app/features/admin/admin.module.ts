import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { SharedModule } from '../../shared/shared.module';
import { AdminRoutingModule } from './admin-routing.module';

import { AdminShellComponent } from './shell/admin-shell.component';
import { AdminSidebarComponent } from './shell/admin-sidebar.component';
import { AdminNavbarComponent } from './shell/admin-navbar.component';
import { AdminDashboardComponent } from './dashboard/admin-dashboard.component';
import { ProductListComponent } from './products/product-list.component';
import { ProductFormComponent } from './products/product-form.component';
import { CategoryListComponent } from './categories/category-list.component';
import { CategoryFormComponent } from './categories/category-form.component';
import { OrderListComponent } from './orders/order-list.component';
import { OrderDetailComponent } from './orders/order-detail.component';
import { CustomerListComponent } from './customers/customer-list.component';
import { CustomerDetailComponent } from './customers/customer-detail.component';
import { CouponListComponent } from './coupons/coupon-list.component';
import { CouponFormComponent } from './coupons/coupon-form.component';
import { SupplementListComponent } from './supplements/supplement-list.component';
import { SupplementFormComponent } from './supplements/supplement-form.component';
import { ZoneListComponent } from './zones/zone-list.component';
import { ZoneFormComponent } from './zones/zone-form.component';
import { SettingsFormComponent } from './settings/settings-form.component';
import { AdminDataTableComponent } from './shared/admin-datatable/admin-datatable.component';
import { AdminHtmlEditorComponent } from './shared/admin-html-editor/admin-html-editor.component';
import { UserListComponent } from './users/user-list.component';
import { UserFormComponent } from './users/user-form.component';
import { GalleryListComponent } from './gallery/gallery-list.component';
import { HomeTemplateFormComponent } from './home-template/home-template-form.component';
import { SitePageListComponent } from './site-pages/site-page-list.component';
import { SitePageFormComponent } from './site-pages/site-page-form.component';
import { QrTablesComponent } from './qr-tables/qr-tables.component';
import { ReservationListComponent } from './reservations/reservation-list.component';
import { AdminStatsComponent } from './stats/admin-stats.component';

const COMPONENTS = [
  AdminShellComponent,
  AdminSidebarComponent,
  AdminNavbarComponent,
  AdminDashboardComponent,
  AdminDataTableComponent,
  AdminHtmlEditorComponent,
  ProductListComponent,
  ProductFormComponent,
  CategoryListComponent,
  CategoryFormComponent,
  OrderListComponent,
  OrderDetailComponent,
  CustomerListComponent,
  CustomerDetailComponent,
  UserListComponent,
  UserFormComponent,
  GalleryListComponent,
  SitePageListComponent,
  SitePageFormComponent,
  CouponListComponent,
  CouponFormComponent,
  SupplementListComponent,
  SupplementFormComponent,
  ZoneListComponent,
  ZoneFormComponent,
  SettingsFormComponent,
  HomeTemplateFormComponent,
  QrTablesComponent,
  ReservationListComponent,
  AdminStatsComponent,
];

@NgModule({
  declarations: [...COMPONENTS],
  imports: [SharedModule, FormsModule, ReactiveFormsModule, DragDropModule, AdminRoutingModule],
})
export class AdminModule {}
