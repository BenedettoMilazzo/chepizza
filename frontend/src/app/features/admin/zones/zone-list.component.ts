import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { AdminDeliveryZone } from '../../../models/admin.model';
import { AdminDataTableColumn } from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage, money } from '../admin-utils';

@Component({
  selector: 'app-admin-zone-list',
  templateUrl: './zone-list.component.html',
  styleUrls: ['./zone-list.component.scss'],
})
export class ZoneListComponent implements OnInit {
  @ViewChild('activeTpl', { static: true }) activeTpl!: TemplateRef<{ $implicit: AdminDeliveryZone }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: AdminDeliveryZone }>;

  loading = true;
  error: string | null = null;
  zones: AdminDeliveryZone[] = [];
  columns: AdminDataTableColumn<AdminDeliveryZone>[] = [];

  readonly money = money;

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.columns = [
      { key: 'name', label: 'Nome', value: (z) => z.name },
      {
        key: 'postal_codes',
        label: 'CAP',
        value: (z) => (z.postal_codes || []).join(', ') || '—',
      },
      { key: 'min_order_amount', label: 'Min. ordine', value: (z) => money(z.min_order_amount), className: 'text-end' },
      { key: 'delivery_fee', label: 'Fee', value: (z) => money(z.delivery_fee), className: 'text-end' },
      {
        key: 'is_active',
        label: 'Attiva',
        value: (z) => (z.is_active ? 'Sì' : 'No'),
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
    this.admin.getZones({ per_page: 200 }).subscribe({
      next: (res) => {
        this.zones = res.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare le zone.');
      },
    });
  }

  async remove(z: AdminDeliveryZone): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare zona?',
      text: `«${z.name}» verrà eliminata.`,
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.deleteZone(z.id).subscribe({
      next: () => {
        this.notify.success('Zona eliminata.');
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
      text: `Stai per eliminare ${ids.length} zone.`,
      confirmText: 'Elimina tutte',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.bulkDeleteZones(ids.map(Number)).subscribe({
      next: () => {
        this.notify.success(`${ids.length} zone eliminate.`);
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }
}
