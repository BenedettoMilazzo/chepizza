import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { ReservationPageComponent } from './reservation-page.component';

const routes: Routes = [{ path: '', component: ReservationPageComponent }];

@NgModule({
  declarations: [ReservationPageComponent],
  imports: [SharedModule, ReactiveFormsModule, RouterModule.forChild(routes)],
})
export class ReservationModule {}
