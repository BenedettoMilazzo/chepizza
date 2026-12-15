import { Component, OnDestroy, OnInit } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import {
  AdminDashboardStats,
  AdminDashboardView,
  AdminOrder,
  AdminOrderQueueItem,
} from '../../../models/admin.model';
import { extractErrorMessage, money, statusBadgeClass, statusLabel } from '../admin-utils';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.scss'],
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  loading = true;
  error: string | null = null;
  stats: AdminDashboardStats | null = null;
  maxBar = 1;
  updatingId: number | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  readonly money = money;
  readonly statusLabel = statusLabel;
  readonly statusBadgeClass = statusBadgeClass;

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.load();
    this.pollTimer = setInterval(() => this.load(true), 25000);
  }

  ngOnDestroy(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
    }
  }

  get view(): AdminDashboardView {
    return this.stats?.view || 'admin';
  }

  load(silent = false): void {
    if (!silent) {
      this.loading = true;
      this.error = null;
    }
    this.admin.getDashboard().subscribe({
      next: (data) => {
        this.stats = data;
        const days = data.sales_by_day || [];
        this.maxBar = Math.max(1, ...days.map((d) => Number(d.total) || 0));
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        if (!silent) {
          this.error = extractErrorMessage(err, 'Impossibile caricare la dashboard.');
        }
      },
    });
  }

  barHeight(total: number | string): string {
    const n = Number(total) || 0;
    return `${Math.max(4, Math.round((n / this.maxBar) * 100))}%`;
  }

  get recentOrders(): AdminOrder[] {
    return (this.stats?.recent_orders || []) as AdminOrder[];
  }

  get topProducts(): Array<{ product_name: string; qty: number; revenue: string | number }> {
    return this.stats?.top_products || [];
  }

  get statusRows(): Array<{ status: string; count: number }> {
    return this.stats?.status_breakdown || [];
  }

  get queue(): AdminOrderQueueItem[] {
    return this.stats?.queue || [];
  }

  get kitchenKpis(): Array<{ label: string; value: string; icon: string }> {
    const k = this.stats?.kpis || {};
    return [
      { label: 'Confermati', value: String(k['confirmed'] ?? 0), icon: 'bi-clipboard-check' },
      { label: 'In preparazione', value: String(k['preparing'] ?? 0), icon: 'bi-fire' },
      { label: 'Pronti', value: String(k['ready'] ?? 0), icon: 'bi-bag-check' },
      { label: 'Completati oggi', value: String(k['completed_today'] ?? 0), icon: 'bi-check2-circle' },
    ];
  }

  get deliveryKpis(): Array<{ label: string; value: string; icon: string }> {
    const k = this.stats?.kpis || {};
    return [
      { label: 'Pronte', value: String(k['ready'] ?? 0), icon: 'bi-bag-check' },
      { label: 'In consegna', value: String(k['out_for_delivery'] ?? 0), icon: 'bi-bicycle' },
      { label: 'Consegnate oggi', value: String(k['completed_today'] ?? 0), icon: 'bi-check2-circle' },
      { label: 'Pizze consegnate', value: String(k['pizzas_delivered'] ?? 0), icon: 'bi-pie-chart' },
    ];
  }

  /** Primary catalog / ops cards with deep links. */
  get catalogCards(): Array<{
    label: string;
    value: string;
    hint: string;
    icon: string;
    link: string;
    tone: string;
  }> {
    const s = this.stats;
    return [
      {
        label: 'Prodotti',
        value: String(s?.products_count ?? '—'),
        hint: `${s?.products_active ?? 0} attivi`,
        icon: 'bi-basket',
        link: '/admin/prodotti',
        tone: 'products',
      },
      {
        label: 'Supplementi',
        value: String(s?.supplements_count ?? '—'),
        hint: `${s?.supplements_active ?? 0} attivi`,
        icon: 'bi-plus-circle',
        link: '/admin/supplementi',
        tone: 'supplements',
      },
      {
        label: 'Ordini',
        value: String(s?.orders_total ?? '—'),
        hint: `${s?.orders_today ?? 0} oggi`,
        icon: 'bi-receipt',
        link: '/admin/ordini',
        tone: 'orders',
      },
      {
        label: 'Clienti',
        value: String(s?.customers_count ?? '—'),
        hint: 'Ruolo user',
        icon: 'bi-people',
        link: '/admin/clienti',
        tone: 'customers',
      },
    ];
  }

  get kpiCards(): Array<{ label: string; value: string; icon: string }> {
    const s = this.stats;
    return [
      { label: 'Ordini oggi', value: String(s?.orders_today ?? '—'), icon: 'bi-receipt' },
      { label: 'In lavorazione', value: String(s?.open_orders ?? s?.preparing ?? '—'), icon: 'bi-fire' },
      { label: 'Completati oggi', value: String(s?.completed_today ?? '—'), icon: 'bi-check2-circle' },
      { label: 'Incasso oggi', value: this.money(s?.revenue_today), icon: 'bi-currency-euro' },
      { label: 'Utenti pannello', value: String(s?.panel_users_count ?? '—'), icon: 'bi-person-gear' },
      {
        label: 'Scontrino medio',
        value: this.money(s?.average_order_value),
        icon: 'bi-graph-up',
      },
    ];
  }

  get fulfillmentTotal(): number {
    const f = this.stats?.fulfillment_breakdown || {};
    return (f.delivery || 0) + (f.pickup || 0);
  }

  fulfillmentCount(key: 'delivery' | 'pickup'): number {
    const f = this.stats?.fulfillment_breakdown || {};
    return f[key] || 0;
  }

  fulfillmentPct(key: 'delivery' | 'pickup'): number {
    if (!this.fulfillmentTotal) return 0;
    return Math.round((this.fulfillmentCount(key) / this.fulfillmentTotal) * 100);
  }

  fulfillmentLabel(method: string): string {
    if (method === 'delivery') return 'Delivery';
    if (method === 'pickup') return 'Asporto';
    if (method === 'dine_in') return 'Al tavolo';
    return method || '—';
  }

  itemsSummary(order: AdminOrderQueueItem): string {
    const items = order.items || [];
    if (!items.length) return '—';
    return items.map((i) => `${i.quantity}× ${i.product_name}`).join(', ');
  }

  setStatus(order: AdminOrderQueueItem, status: string): void {
    if (this.updatingId != null) {
      return;
    }
    this.updatingId = order.id;
    this.admin.updateOrderStatus(order.id, status).subscribe({
      next: () => {
        this.updatingId = null;
        this.notify.success(`Ordine ${order.number}: ${statusLabel(status)}`);
        this.load(true);
      },
      error: (err) => {
        this.updatingId = null;
        this.notify.error(extractErrorMessage(err, 'Aggiornamento stato non riuscito.'));
      },
    });
  }
}
