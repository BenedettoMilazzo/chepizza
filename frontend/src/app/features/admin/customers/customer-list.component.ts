import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { AdminCustomer } from '../../../models/admin.model';
import { AdminDataTableColumn } from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage } from '../admin-utils';

@Component({
  selector: 'app-admin-customer-list',
  templateUrl: './customer-list.component.html',
  styleUrls: ['./customer-list.component.scss'],
})
export class CustomerListComponent implements OnInit {
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: AdminCustomer }>;

  loading = true;
  error: string | null = null;
  customers: AdminCustomer[] = [];
  columns: AdminDataTableColumn<AdminCustomer>[] = [];

  constructor(private readonly admin: AdminService) {}

  ngOnInit(): void {
    this.columns = [
      {
        key: 'name',
        label: 'Nome',
        value: (c) => [c.first_name, c.last_name].filter(Boolean).join(' ') || c.name,
      },
      { key: 'email', label: 'Email', value: (c) => c.email },
      { key: 'phone', label: 'Telefono', value: (c) => c.phone_mobile || c.phone || '—' },
      { key: 'codice_fiscale', label: 'CF', value: (c) => c.codice_fiscale || '—' },
      { key: 'orders_count', label: 'Ordini', value: (c) => c.orders_count ?? '—' },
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
    this.admin.getCustomers({ per_page: 200 }).subscribe({
      next: (res) => {
        this.customers = res.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare i clienti.');
      },
    });
  }
}
