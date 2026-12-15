import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SharedModule } from '../../shared/shared.module';
import { MenuRoutingModule } from './menu-routing.module';
import { MenuPageComponent } from './menu-page/menu-page.component';
import { ProductDetailComponent } from './product-detail/product-detail.component';

@NgModule({
  declarations: [MenuPageComponent, ProductDetailComponent],
  imports: [SharedModule, FormsModule, MenuRoutingModule],
})
export class MenuModule {}
