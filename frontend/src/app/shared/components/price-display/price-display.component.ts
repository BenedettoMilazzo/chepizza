import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-price-display',
  templateUrl: './price-display.component.html',
  styleUrls: ['./price-display.component.scss'],
})
export class PriceDisplayComponent {
  @Input() value: string | number | null | undefined;
  @Input() currency = 'EUR';

  get amount(): number {
    const n = typeof this.value === 'string' ? parseFloat(this.value) : Number(this.value ?? 0);
    return Number.isFinite(n) ? n : 0;
  }
}
