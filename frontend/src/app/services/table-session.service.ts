import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

const STORAGE_KEY = 'che_pizza_table';

export interface TableSession {
  number: number;
  token?: string | null;
}

@Injectable({ providedIn: 'root' })
export class TableSessionService {
  private readonly subject = new BehaviorSubject<TableSession | null>(this.read());
  readonly table$ = this.subject.asObservable();

  get current(): TableSession | null {
    return this.subject.value;
  }

  get tableNumber(): number | null {
    return this.subject.value?.number ?? null;
  }

  setFromQuery(tavolo: string | null, token: string | null = null): void {
    const n = tavolo ? parseInt(tavolo, 10) : NaN;
    if (!Number.isFinite(n) || n < 1) {
      return;
    }
    const session: TableSession = { number: n, token: token || null };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.subject.next(session);
  }

  clear(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    this.subject.next(null);
  }

  private read(): TableSession | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as TableSession;
      if (!parsed?.number || parsed.number < 1) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }
}
