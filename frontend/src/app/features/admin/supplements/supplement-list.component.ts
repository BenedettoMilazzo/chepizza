import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { AdminSupplement } from '../../../models/admin.model';
import { AdminDataTableColumn } from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage, money } from '../admin-utils';

@Component({
  selector: 'app-admin-supplement-list',
  templateUrl: './supplement-list.component.html',
  styleUrls: ['./supplement-list.component.scss'],
})
export class SupplementListComponent implements OnInit {
  @ViewChild('activeTpl', { static: true }) activeTpl!: TemplateRef<{ $implicit: AdminSupplement }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: AdminSupplement }>;

  loading = true;
  error: string | null = null;
  supplements: AdminSupplement[] = [];
  columns: AdminDataTableColumn<AdminSupplement>[] = [];

  readonly money = money;

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.columns = [
      { key: 'name', label: 'Nome', value: (s) => s.name },
      { key: 'slug', label: 'Slug', value: (s) => s.slug },
      { key: 'price', label: 'Prezzo', value: (s) => money(s.price) },
      { key: 'sort_order', label: 'Ordine', value: (s) => s.sort_order },
      {
        key: 'is_active',
        label: 'Attivo',
        value: (s) => (s.is_active ? 'Sì' : 'No'),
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
    this.admin.getSupplements({ per_page: 200 }).subscribe({
      next: (res) => {
        this.supplements = res.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare i supplementi.');
      },
    });
  }

  async remove(s: AdminSupplement): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare supplemento?',
      text: `«${s.name}» verrà eliminato.`,
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.deleteSupplement(s.id).subscribe({
      next: () => {
        this.notify.success('Supplemento eliminato.');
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
      text: `Stai per eliminare ${ids.length} supplementi.`,
      confirmText: 'Elimina tutti',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.bulkDeleteSupplements(ids.map(Number)).subscribe({
      next: () => {
        this.notify.success(`${ids.length} supplementi eliminati.`);
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }
}
