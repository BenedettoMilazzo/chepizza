import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { OrderConfirmationComponent } from './order-confirmation.component';

const routes: Routes = [
  { path: ':numero/confermato', component: OrderConfirmationComponent },
];

@NgModule({
  declarations: [OrderConfirmationComponent],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class OrderModule {}
