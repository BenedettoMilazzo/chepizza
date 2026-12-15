import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { SharedModule } from '../../shared/shared.module';
import { InfoRoutingModule } from './info-routing.module';
import { InfoPageComponent } from './info-page/info-page.component';

@NgModule({
  declarations: [InfoPageComponent],
  imports: [SharedModule, ReactiveFormsModule, InfoRoutingModule],
})
export class InfoModule {}
