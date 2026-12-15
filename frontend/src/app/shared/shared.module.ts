import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { LoadingSpinnerComponent } from './components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from './components/empty-state/empty-state.component';
import { ErrorStateComponent } from './components/error-state/error-state.component';
import { PriceDisplayComponent } from './components/price-display/price-display.component';
import { ProductCardComponent } from './components/product-card/product-card.component';
import { TranslatePipe } from './pipes/translate.pipe';

const SHARED = [
  LoadingSpinnerComponent,
  EmptyStateComponent,
  ErrorStateComponent,
  PriceDisplayComponent,
  ProductCardComponent,
  TranslatePipe,
];

@NgModule({
  declarations: [...SHARED],
  imports: [CommonModule, RouterModule],
  exports: [...SHARED, CommonModule, RouterModule],
})
export class SharedModule {}
