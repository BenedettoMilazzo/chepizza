import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { CartRoutingModule } from './cart-routing.module';
import { CartPlaceholderComponent } from './cart-placeholder/cart-placeholder.component';

@NgModule({
  declarations: [CartPlaceholderComponent],
  imports: [SharedModule, CartRoutingModule],
})
export class CartModule {}
