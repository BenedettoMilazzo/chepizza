import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AdminService } from '../../../services/admin.service';
import { AuthService } from '../../../services/auth.service';
import { NotifyService } from '../../../services/notify.service';
import { AdminOrder, AdminOrderItem } from '../../../models/admin.model';
import { productImageUrl } from '../../../utils/media-url';
import {
  allowedNextStatuses,
  extractErrorMessage,
  money,
  statusBadgeClass,
  statusLabel,
} from '../admin-utils';

@Component({
  selector: 'app-admin-order-detail',
  templateUrl: './order-detail.component.html',
  styleUrls: ['./order-detail.component.scss'],
})
export class OrderDetailComponent implements OnInit {
  loading = true;
  updating = false;
  error: string | null = null;
  actionError: string | null = null;
  order: AdminOrder | null = null;
  note = '';

  readonly money = money;
  readonly statusLabel = statusLabel;
  readonly statusBadgeClass = statusBadgeClass;

  itemImageUrl(item: AdminOrderItem): string {
    const img = item.product_image;
    return productImageUrl(img?.path, img?.url);
  }

  constructor(
    private readonly admin: AdminService,
    private readonly auth: AuthService,
    private readonly route: ActivatedRoute,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.loading = false;
      this.error = 'Ordine non valido.';
      return;
    }
    this.load(id);
  }

  load(id: number): void {
    this.loading = true;
    this.error = null;
    this.admin.getOrder(id).subscribe({
      next: (order) => {
        this.order = order;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Ordine non trovato.');
      },
    });
  }

  nextStatuses(): string[] {
    if (!this.order) {
      return [];
    }
    const role = this.auth.currentUser?.role || '';
    return allowedNextStatuses(
      this.order.status,
      this.order.fulfillment_method,
      this.order.allowed_next_statuses,
      role
    );
  }

  setStatus(status: string): void {
    if (!this.order || this.updating) {
      return;
    }
    this.updating = true;
    this.actionError = null;
    this.admin.updateOrderStatus(this.order.id, status, this.note || undefined).subscribe({
      next: (order) => {
        this.order = order;
        this.note = '';
        this.updating = false;
        this.notify.success(`Stato aggiornato: ${statusLabel(order.status)}.`);
      },
      error: (err) => {
        this.updating = false;
        this.actionError = extractErrorMessage(err, 'Aggiornamento stato non riuscito.');
        this.notify.error(this.actionError);
      },
    });
  }
}
