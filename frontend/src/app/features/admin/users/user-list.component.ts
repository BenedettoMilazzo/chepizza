import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { AdminDataTableColumn } from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage } from '../admin-utils';

export interface AdminPanelUser {
  id: number;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  email: string;
  phone?: string | null;
  role: string;
  role_label?: string;
  orders_count?: number;
  created_at?: string;
}

@Component({
  selector: 'app-admin-user-list',
  templateUrl: './user-list.component.html',
  styleUrls: ['./user-list.component.scss'],
})
export class UserListComponent implements OnInit {
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: AdminPanelUser }>;
  @ViewChild('roleTpl', { static: true }) roleTpl!: TemplateRef<{ $implicit: AdminPanelUser }>;

  loading = true;
  error: string | null = null;
  users: AdminPanelUser[] = [];
  columns: AdminDataTableColumn<AdminPanelUser>[] = [];

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.columns = [
      { key: 'name', label: 'Nome', value: (u) => u.name },
      { key: 'email', label: 'Email', value: (u) => u.email },
      { key: 'phone', label: 'Telefono', value: (u) => u.phone || '—' },
      { key: 'role', label: 'Ruolo', value: (u) => u.role, cellTemplate: this.roleTpl },
      {
        key: 'created_at',
        label: 'Creato',
        value: (u) => (u.created_at ? new Date(u.created_at).toLocaleDateString('it-IT') : '—'),
      },
      { key: 'actions', label: '', sortable: false, exportable: false, cellTemplate: this.actionsTpl, className: 'text-end' },
    ];
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.admin.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare gli utenti.');
      },
    });
  }

  onBulkDelete(ids: (number | string)[]): void {
    this.admin.bulkDeleteUsers(ids.map(Number)).subscribe({
      next: () => {
        this.notify.success(`${ids.length} utenti eliminati.`);
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }

  async remove(user: AdminPanelUser): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare utente?',
      text: `«${user.name}» verrà eliminato.`,
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.deleteUser(user.id).subscribe({
      next: () => {
        this.notify.success('Utente eliminato.');
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }

  onImport(rows: Record<string, string>[]): void {
    // Import minimale: crea utenti da CSV con colonne name,email,role,password
    let pending = rows.length;
    if (!pending) return;
    rows.forEach((row) => {
      const name = row['name'] || row['Nome'] || '';
      const email = row['email'] || row['Email'] || '';
      const role = (row['role'] || row['Ruolo'] || 'editor').toLowerCase();
      const password = row['password'] || row['Password'] || 'password';
      if (!name || !email) {
        pending -= 1;
        return;
      }
      this.admin
        .createUser({
          name,
          email,
          role,
          password,
          password_confirmation: password,
        })
        .subscribe({
          next: () => {
            pending -= 1;
            if (pending <= 0) this.load();
          },
          error: () => {
            pending -= 1;
            if (pending <= 0) this.load();
          },
        });
    });
  }
}
