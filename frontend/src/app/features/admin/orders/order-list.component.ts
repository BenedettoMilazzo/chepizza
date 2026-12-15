import { Component, OnDestroy, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { AuthService } from '../../../services/auth.service';
import { NotifyService } from '../../../services/notify.service';
import { AdminOrder } from '../../../models/admin.model';
import { AdminDataTableColumn } from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage, money, statusBadgeClass, statusLabel } from '../admin-utils';

@Component({
  selector: 'app-admin-order-list',
  templateUrl: './order-list.component.html',
  styleUrls: ['./order-list.component.scss'],
})
export class OrderListComponent implements OnInit, OnDestroy {
  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<{ $implicit: AdminOrder }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: AdminOrder }>;

  loading = true;
  error: string | null = null;
  orders: AdminOrder[] = [];
  statusFilter = '';
  fulfillmentFilter = '';
  columns: AdminDataTableColumn<AdminOrder>[] = [];
  canManageOrders = false;
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  readonly money = money;
  readonly statusLabel = statusLabel;
  readonly statusBadgeClass = statusBadgeClass;

  readonly statusOptions = [
    { value: '', label: 'Tutti' },
    { value: 'pending_payment', label: 'In attesa pagamento' },
    { value: 'confirmed', label: 'Confermato' },
    { value: 'preparing', label: 'In preparazione' },
    { value: 'ready', label: 'Pronto' },
    { value: 'out_for_delivery', label: 'In consegna' },
    { value: 'completed', label: 'Completato' },
    { value: 'cancelled', label: 'Annullato' },
  ];

  constructor(
    private readonly admin: AdminService,
    private readonly auth: AuthService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    const role = (this.auth.currentUser?.role || '').toLowerCase();
    this.canManageOrders = role === 'admin';
    if (role === 'pizzaiolo') {
      this.statusFilter = 'preparing';
    } else if (role === 'rider') {
      this.statusFilter = 'ready';
      this.fulfillmentFilter = 'delivery';
    }

    this.columns = [
      { key: 'number', label: 'N°', value: (o) => o.number },
      {
        key: 'created_at',
        label: 'Data',
        value: (o) => this.formatDate(o.created_at),
      },
      {
        key: 'customer',
        label: 'Cliente',
        value: (o) => o.guest_name || o.user?.name || '—',
      },
      {
        key: 'fulfillment_method',
        label: 'Modalità',
        value: (o) => o.fulfillment_method || '—',
      },
      {
        key: 'status',
        label: 'Stato',
        value: (o) => statusLabel(o.status),
        cellTemplate: this.statusTpl,
      },
      {
        key: 'total',
        label: 'Totale',
        value: (o) => money(o.total),
        className: 'text-end',
      },
      {
        key: 'actions',
        label: '',
        sortable: false,
        exportable: false,
        cellTemplate: this.actionsTpl,
        className: 'text-end',
      },
    ];
    this.load();
    this.pollTimer = setInterval(() => this.load(true), 30000);
  }

  ngOnDestroy(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
    }
  }

  load(silent = false): void {
    if (!silent) {
      this.loading = true;
      this.error = null;
    }
    this.admin
      .getOrders({
        status: this.statusFilter || undefined,
        fulfillment_method: this.fulfillmentFilter || undefined,
        per_page: 100,
      })
      .subscribe({
        next: (res) => {
          this.orders = res.data || [];
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          if (!silent) {
            this.error = extractErrorMessage(err, 'Impossibile caricare gli ordini.');
            this.notify.error(this.error);
          }
        },
      });
  }

  async remove(order: AdminOrder): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare ordine?',
      text: `«${order.number}» verrà eliminato.`,
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.deleteOrder(order.id).subscribe({
      next: () => {
        this.notify.success('Ordine eliminato.');
        this.load();
      },
      error: (err) => {
        this.notify.error(extractErrorMessage(err, 'Eliminazione non riuscita.'));
      },
    });
  }

  async onBulkDelete(ids: (number | string)[]): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare selezione?',
      text: `Stai per eliminare ${ids.length} ordini.`,
      confirmText: 'Elimina tutti',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.bulkDeleteOrders(ids.map(Number)).subscribe({
      next: () => {
        this.notify.success(`${ids.length} ordini eliminati.`);
        this.load();
      },
      error: (err) => {
        this.notify.error(extractErrorMessage(err, 'Eliminazione non riuscita.'));
      },
    });
  }

  onImport(rows: Record<string, string>[]): void {
    if (!rows.length) {
      return;
    }
    this.admin.importOrders(rows).subscribe({
      next: (res) => {
        this.notify.success(
          `Import: ${res.created} creati, ${res.updated} aggiornati, ${res.skipped} saltati.`
        );
        this.load();
      },
      error: (err) => {
        this.notify.error(extractErrorMessage(err, 'Import non riuscito.'));
      },
    });
  }

  private formatDate(value?: string | null): string {
    if (!value) {
      return '—';
    }
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) {
      return value;
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}
