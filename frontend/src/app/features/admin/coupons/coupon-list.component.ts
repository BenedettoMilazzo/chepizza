import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { AdminCoupon } from '../../../models/admin.model';
import { AdminDataTableColumn } from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage, money } from '../admin-utils';

@Component({
  selector: 'app-admin-coupon-list',
  templateUrl: './coupon-list.component.html',
  styleUrls: ['./coupon-list.component.scss'],
})
export class CouponListComponent implements OnInit {
  @ViewChild('activeTpl', { static: true }) activeTpl!: TemplateRef<{ $implicit: AdminCoupon }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: AdminCoupon }>;

  loading = true;
  error: string | null = null;
  coupons: AdminCoupon[] = [];
  columns: AdminDataTableColumn<AdminCoupon>[] = [];

  readonly money = money;

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.columns = [
      { key: 'code', label: 'Codice', value: (c) => c.code },
      { key: 'name', label: 'Nome', value: (c) => c.name },
      { key: 'value', label: 'Valore', value: (c) => this.formatValue(c) },
      {
        key: 'validity',
        label: 'Validità',
        value: (c) => {
          if (!c.starts_at && !c.ends_at) return '—';
          const a = c.starts_at ? new Date(c.starts_at).toLocaleDateString('it-IT') : '…';
          const b = c.ends_at ? new Date(c.ends_at).toLocaleDateString('it-IT') : '…';
          return `${a} – ${b}`;
        },
      },
      {
        key: 'is_active',
        label: 'Attivo',
        value: (c) => (c.is_active ? 'Sì' : 'No'),
        cellTemplate: this.activeTpl,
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
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.admin.getCoupons({ per_page: 200 }).subscribe({
      next: (res) => {
        this.coupons = res.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare i coupon.');
      },
    });
  }

  formatValue(c: AdminCoupon): string {
    return c.type === 'percent' ? `${c.value}%` : money(c.value);
  }

  async remove(c: AdminCoupon): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare coupon?',
      text: `«${c.code}» verrà eliminato.`,
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.deleteCoupon(c.id).subscribe({
      next: () => {
        this.notify.success('Coupon eliminato.');
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }

  async onBulkDelete(ids: (number | string)[]): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare selezione?',
      text: `Stai per eliminare ${ids.length} coupon.`,
      confirmText: 'Elimina tutti',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.bulkDeleteCoupons(ids.map(Number)).subscribe({
      next: () => {
        this.notify.success(`${ids.length} coupon eliminati.`);
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }
}
