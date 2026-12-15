import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { InfoPageComponent } from './info-page/info-page.component';

const routes: Routes = [
  { path: '', component: InfoPageComponent },
  { path: ':slug', component: InfoPageComponent, data: { pageKey: 'custom' } },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class InfoRoutingModule {}
