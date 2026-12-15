import { Component, OnInit } from '@angular/core';
import { CustomerStatsBlock, RoleStatsPayload } from '../../../models/stats.model';
import { StatsService } from '../../../services/stats.service';

@Component({
  selector: 'app-account-stats',
  templateUrl: './account-stats.component.html',
  styleUrls: ['./account-stats.component.scss'],
})
export class AccountStatsComponent implements OnInit {
  loading = false;
  error: string | null = null;
  payload: RoleStatsPayload | null = null;
  from = '';
  to = '';

  constructor(private readonly statsApi: StatsService) {}

  ngOnInit(): void {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - 89);
    this.from = this.toInputDate(from);
    this.to = this.toInputDate(to);
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.statsApi.getMine({ from: this.from || undefined, to: this.to || undefined }).subscribe({
      next: (data) => {
        this.payload = data;
        this.loading = false;
      },
      error: (err) => {
        const e = err as { error?: { message?: string } };
        this.error = e?.error?.message || 'Impossibile caricare le tue statistiche.';
        this.loading = false;
      },
    });
  }

  get customer(): CustomerStatsBlock | null {
    return this.payload?.customer ?? null;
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

  private toInputDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
