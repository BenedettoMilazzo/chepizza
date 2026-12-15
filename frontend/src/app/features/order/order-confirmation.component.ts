import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { OrderSummary } from '../../models/order.model';
import { OrderService } from '../../services/order.service';

@Component({
  selector: 'app-order-confirmation',
  templateUrl: './order-confirmation.component.html',
  styleUrls: ['./order-confirmation.component.scss'],
})
export class OrderConfirmationComponent implements OnInit {
  order: OrderSummary | null = null;
  loading = true;
  error: string | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly orders: OrderService
  ) {}

  ngOnInit(): void {
    const number = this.route.snapshot.paramMap.get('numero');
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!number) {
      this.error = 'Ordine non specificato.';
      this.loading = false;
      return;
    }
    this.orders.confirmation(number, token).subscribe({
      next: (order) => {
        this.order = order;
        this.loading = false;
      },
      error: (err) => {
        this.error = err?.error?.message || 'Non puoi visualizzare questo ordine.';
        this.loading = false;
      },
    });
  }
}
