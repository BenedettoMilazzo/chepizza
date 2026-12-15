import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AccountHubComponent } from './account-hub/account-hub.component';
import { WishlistPageComponent } from './wishlist-page/wishlist-page.component';
import { AccountStatsComponent } from './stats-page/account-stats.component';

const routes: Routes = [
  { path: '', component: AccountHubComponent },
  { path: 'preferiti', component: WishlistPageComponent },
  { path: 'statistiche', component: AccountStatsComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AccountRoutingModule {}
