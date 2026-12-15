import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AdminShellComponent } from './shell/admin-shell.component';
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
import { UserListComponent } from './users/user-list.component';
import { UserFormComponent } from './users/user-form.component';
import { GalleryListComponent } from './gallery/gallery-list.component';
import { HomeTemplateFormComponent } from './home-template/home-template-form.component';
import { SitePageListComponent } from './site-pages/site-page-list.component';
import { SitePageFormComponent } from './site-pages/site-page-form.component';
import { QrTablesComponent } from './qr-tables/qr-tables.component';
import { ReservationListComponent } from './reservations/reservation-list.component';
import { AdminStatsComponent } from './stats/admin-stats.component';

const routes: Routes = [
  {
    path: '',
    component: AdminShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', component: AdminDashboardComponent },
      { path: 'home-template', component: HomeTemplateFormComponent },
      { path: 'prodotti', component: ProductListComponent },
      { path: 'prodotti/nuovo', component: ProductFormComponent },
      { path: 'prodotti/:id', component: ProductFormComponent },
      { path: 'categorie', component: CategoryListComponent },
      { path: 'categorie/nuovo', component: CategoryFormComponent },
      { path: 'categorie/:id', component: CategoryFormComponent },
      { path: 'supplementi', component: SupplementListComponent },
      { path: 'supplementi/nuovo', component: SupplementFormComponent },
      { path: 'supplementi/:id', component: SupplementFormComponent },
      { path: 'ordini', component: OrderListComponent },
      { path: 'ordini/:id', component: OrderDetailComponent },
      { path: 'clienti', component: CustomerListComponent },
      { path: 'clienti/:id', component: CustomerDetailComponent },
      { path: 'utenti', component: UserListComponent },
      { path: 'utenti/nuovo', component: UserFormComponent },
      { path: 'utenti/:id', component: UserFormComponent },
      { path: 'gallery', component: GalleryListComponent },
      { path: 'pagine', component: SitePageListComponent },
      { path: 'pagine/nuova', component: SitePageFormComponent },
      { path: 'pagine/:slug', component: SitePageFormComponent },
      { path: 'coupon', component: CouponListComponent },
      { path: 'coupon/nuovo', component: CouponFormComponent },
      { path: 'coupon/:id', component: CouponFormComponent },
      { path: 'zone-consegna', component: ZoneListComponent },
      { path: 'zone-consegna/nuovo', component: ZoneFormComponent },
      { path: 'zone-consegna/:id', component: ZoneFormComponent },
      { path: 'qr-tavoli', component: QrTablesComponent },
      { path: 'prenotazioni', component: ReservationListComponent },
      { path: 'statistiche', component: AdminStatsComponent },
      { path: 'impostazioni', pathMatch: 'full', redirectTo: '/admin/impostazioni/profile' },
      { path: 'impostazioni/pages', pathMatch: 'full', redirectTo: '/admin/pagine' },
      { path: 'impostazioni/:tab', component: SettingsFormComponent },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AdminRoutingModule {}
