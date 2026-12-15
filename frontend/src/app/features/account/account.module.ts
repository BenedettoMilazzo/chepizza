import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SharedModule } from '../../shared/shared.module';
import { AccountRoutingModule } from './account-routing.module';
import { AccountHubComponent } from './account-hub/account-hub.component';
import { WishlistPageComponent } from './wishlist-page/wishlist-page.component';
import { AccountStatsComponent } from './stats-page/account-stats.component';

@NgModule({
  declarations: [AccountHubComponent, WishlistPageComponent, AccountStatsComponent],
  imports: [SharedModule, FormsModule, AccountRoutingModule],
})
export class AccountModule {}
