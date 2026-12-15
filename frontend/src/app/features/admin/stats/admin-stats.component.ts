import { Component, OnInit } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { extractErrorMessage } from '../admin-utils';
import {
  AdminStatsBlock,
  PizzaioloStatsBlock,
  RiderStatsBlock,
  RoleStatsPayload,
} from '../../../models/stats.model';

@Component({
  selector: 'app-admin-stats',
  templateUrl: './admin-stats.component.html',
  styleUrls: ['./admin-stats.component.scss'],
})
export class AdminStatsComponent implements OnInit {
  loading = false;
  error: string | null = null;
  payload: RoleStatsPayload | null = null;
  from = '';
  to = '';

  constructor(private readonly adminApi: AdminService) {}

  ngOnInit(): void {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - 29);
    this.from = this.toInputDate(from);
    this.to = this.toInputDate(to);
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.adminApi.getStats({ from: this.from || undefined, to: this.to || undefined }).subscribe({
      next: (data) => {
        this.payload = data;
        this.loading = false;
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Impossibile caricare le statistiche.');
        this.loading = false;
      },
    });
  }

  get role(): string {
    return this.payload?.role || '';
  }

  get adminBlock(): AdminStatsBlock | null {
    return this.payload?.admin ?? null;
  }

  get riderBlock(): RiderStatsBlock | null {
    return this.payload?.rider ?? null;
  }

  get pizzaioloBlock(): PizzaioloStatsBlock | null {
    return this.payload?.pizzaiolo ?? null;
  }

  money(v: string | number | null | undefined): string {
    const n = typeof v === 'number' ? v : parseFloat(String(v ?? '0'));
    if (!Number.isFinite(n)) {
      return '€ 0,00';
    }
    return (
      '€ ' +
      n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    );
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      pending_payment: 'In attesa pagamento',
      confirmed: 'Confermato',
      preparing: 'In preparazione',
      ready: 'Pronto',
      out_for_delivery: 'In consegna',
      completed: 'Completato',
      cancelled: 'Annullato',
      failed_payment: 'Pagamento fallito',
    };
    return map[status] || status;
  }

  barHeight(total: string): string {
    const days = this.adminBlock?.sales_by_day || [];
    const max = Math.max(...days.map((d) => parseFloat(d.total) || 0), 1);
    const v = parseFloat(total) || 0;
    return `${Math.max(4, Math.round((v / max) * 100))}%`;
  }

  private toInputDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
