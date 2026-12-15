import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CartPlaceholderComponent } from './cart-placeholder/cart-placeholder.component';

const routes: Routes = [
  { path: '', component: CartPlaceholderComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CartRoutingModule {}
