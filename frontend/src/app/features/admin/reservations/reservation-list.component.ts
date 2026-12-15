import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { ReservationDto } from '../../../services/reservation.service';
import { AdminDataTableColumn } from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage } from '../admin-utils';

@Component({
  selector: 'app-admin-reservation-list',
  templateUrl: './reservation-list.component.html',
  styleUrls: ['./reservation-list.component.scss'],
})
export class ReservationListComponent implements OnInit {
  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<{ $implicit: ReservationDto }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: ReservationDto }>;

  loading = true;
  error: string | null = null;
  rows: ReservationDto[] = [];
  columns: AdminDataTableColumn<ReservationDto>[] = [];
  busyId: number | null = null;
  statusFilter = '';

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.columns = [
      {
        key: 'date',
        label: 'Data / fascia',
        value: (r) => `${r.date} · ${r.slot_label || r.time}`,
      },
      { key: 'name', label: 'Ospite', value: (r) => r.name },
      { key: 'phone', label: 'Telefono', value: (r) => r.phone },
      { key: 'guests', label: 'Coperti', value: (r) => r.guests, className: 'text-end' },
      {
        key: 'table',
        label: 'Tavolo',
        value: (r) =>
          r.table
            ? `T${r.table.number}${r.table.label ? ' · ' + r.table.label : ''}`
            : '—',
      },
      {
        key: 'status',
        label: 'Stato',
        value: (r) => r.status,
        cellTemplate: this.statusTpl,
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
    this.admin
      .getReservations(this.statusFilter ? { status: this.statusFilter } : undefined)
      .subscribe({
        next: (rows) => {
          this.rows = rows || [];
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.error = extractErrorMessage(err, 'Impossibile caricare le prenotazioni.');
          this.notify.error(this.error);
        },
      });
  }

  setStatus(row: ReservationDto, status: string): void {
    this.busyId = row.id;
    this.admin.updateReservation(row.id, { status }).subscribe({
      next: (updated) => {
        Object.assign(row, updated);
        this.busyId = null;
        this.notify.success(`Prenotazione #${row.id}: ${status}.`);
      },
      error: (err) => {
        this.busyId = null;
        this.notify.error(extractErrorMessage(err, 'Aggiornamento non riuscito.'));
      },
    });
  }

  async remove(row: ReservationDto): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare prenotazione?',
      text: `#${row.id} — ${row.name} (${row.date} ${row.time})`,
      confirmText: 'Elimina',
      danger: true,
    });
    if (!ok) {
      return;
    }
    this.busyId = row.id;
    this.admin.deleteReservation(row.id).subscribe({
      next: () => {
        this.busyId = null;
        this.notify.success('Prenotazione eliminata.');
        this.load();
      },
      error: (err) => {
        this.busyId = null;
        this.notify.error(extractErrorMessage(err, 'Eliminazione non riuscita.'));
      },
    });
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'confirmed':
        return 'Confermata';
      case 'cancelled':
        return 'Annullata';
      case 'completed':
        return 'Completata';
      default:
        return 'In attesa';
    }
  }
}
