import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { CheckoutPageComponent } from './checkout-page.component';

const routes: Routes = [{ path: '', component: CheckoutPageComponent }];

@NgModule({
  declarations: [CheckoutPageComponent],
  imports: [SharedModule, FormsModule, RouterModule.forChild(routes)],
})
export class CheckoutModule {}
