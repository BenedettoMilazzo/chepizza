import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PublicShellComponent } from './layout/public-shell/public-shell.component';
import { NotFoundComponent } from './features/info/not-found/not-found.component';
import { AuthGuard } from './guards/auth.guard';
import { AdminGuard } from './guards/admin.guard';
import {
  AdminLoginRedirectComponent,
  AdminLoginRedirectGuard,
} from './guards/admin-login-redirect.guard';

const info = (pageKey: string) => ({
  path: pageKey,
  loadChildren: () => import('./features/info/info.module').then((m) => m.InfoModule),
  data: { pageKey },
});

const routes: Routes = [
  // Unified login: /admin/login is an alias of /login (preserves returnUrl).
  {
    path: 'admin/login',
    canActivate: [AdminLoginRedirectGuard],
    component: AdminLoginRedirectComponent,
  },
  {
    path: 'admin',
    canActivate: [AuthGuard, AdminGuard],
    loadChildren: () => import('./features/admin/admin.module').then((m) => m.AdminModule),
  },
  {
    path: '',
    component: PublicShellComponent,
    children: [
      {
        path: '',
        loadChildren: () => import('./features/home/home.module').then((m) => m.HomeModule),
      },
      {
        path: 'menu',
        loadChildren: () => import('./features/menu/menu.module').then((m) => m.MenuModule),
      },
      {
        path: 'prenota',
        loadChildren: () =>
          import('./features/reservation/reservation.module').then((m) => m.ReservationModule),
      },
      {
        path: 'carrello',
        loadChildren: () => import('./features/cart/cart.module').then((m) => m.CartModule),
      },
      {
        path: 'checkout',
        loadChildren: () =>
          import('./features/checkout/checkout.module').then((m) => m.CheckoutModule),
      },
      {
        path: 'ordine',
        loadChildren: () => import('./features/order/order.module').then((m) => m.OrderModule),
      },
      {
        path: 'login',
        loadChildren: () => import('./features/auth/auth.module').then((m) => m.AuthModule),
      },
      {
        path: 'registrazione',
        loadChildren: () =>
          import('./features/auth/register.module').then((m) => m.RegisterModule),
      },
      info('chi-siamo'),
      info('delivery'),
      info('offerte'),
      info('contatti'),
      info('faq'),
      info('privacy'),
      info('cookie-policy'),
      info('termini-e-condizioni'),
      { path: 'privacy-policy', redirectTo: 'privacy', pathMatch: 'full' },
      { path: 'terms-and-conditions', redirectTo: 'termini-e-condizioni', pathMatch: 'full' },
      { path: 'termini', redirectTo: 'termini-e-condizioni', pathMatch: 'full' },
      {
        path: 'account',
        canActivate: [AuthGuard],
        loadChildren: () =>
          import('./features/account/account.module').then((m) => m.AccountModule),
      },
      {
        path: 'pagina',
        loadChildren: () => import('./features/info/info.module').then((m) => m.InfoModule),
        data: { pageKey: 'custom' },
      },
      { path: '**', component: NotFoundComponent },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { scrollPositionRestoration: 'enabled' })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
