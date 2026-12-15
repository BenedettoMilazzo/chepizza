import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import { AddressCheckResult, AvailabilitySlot, DeliveryZoneDto } from '../models/order.model';

export interface AddressSuggestion {
  id: string;
  label: string;
  provider: 'google' | 'osm' | string;
  needs_resolve?: boolean;
  street?: string | null;
  street_number?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export interface AddressAutocompleteResult {
  provider: string;
  suggestions: AddressSuggestion[];
}

@Injectable({ providedIn: 'root' })
export class DeliveryService {
  constructor(private readonly api: ApiService) {}

  zones(): Observable<DeliveryZoneDto[]> {
    return this.api.get<DeliveryZoneDto[]>('/delivery/zones').pipe(map((r) => r.data ?? []));
  }

  checkAddress(postalCode: string, city?: string): Observable<AddressCheckResult> {
    return this.api
      .post<AddressCheckResult>('/delivery/check-address', {
        postal_code: postalCode,
        city,
      })
      .pipe(map((r) => r.data));
  }

  addressAutocomplete(query: string, limit = 6): Observable<AddressAutocompleteResult> {
    return this.api
      .get<AddressAutocompleteResult>('/delivery/address-autocomplete', {
        q: query,
        limit,
      })
      .pipe(
        map((r) => ({
          provider: r.data?.provider || 'none',
          suggestions: r.data?.suggestions ?? [],
        }))
      );
  }

  addressResolve(provider: string, id: string): Observable<AddressSuggestion> {
    return this.api
      .get<AddressSuggestion>('/delivery/address-resolve', { provider, id })
      .pipe(map((r) => r.data));
  }

  availability(method: 'delivery' | 'pickup', date?: string): Observable<{
    slots: AvailabilitySlot[];
    closed: boolean;
    reason: string | null;
  }> {
    return this.api
      .get<{
        slots?: Array<Partial<AvailabilitySlot> & {
          capacity?: number;
          booked_count?: number;
          remaining?: number;
        }>;
        windows?: Array<{ opens_at: string; closes_at: string }>;
        date?: string;
        closed?: boolean;
        reason?: string | null;
      }>('/delivery/availability', { method, date })
      .pipe(
        map((r) => {
          const data = r.data;
          const day = data?.date || date || new Date().toISOString().slice(0, 10);
          const closed = !!data?.closed || (!(data?.slots?.length) && !(data?.windows?.length));
          const reason = data?.reason || (closed ? 'Locale chiuso in questa data.' : null);

          if (data?.slots?.length) {
            return {
              slots: data.slots.map((s) => this.normalizeSlot(s, day)),
              closed: false,
              reason: null,
            };
          }

          // Fallback: split opening windows into 30-minute intervals
          const slots = this.splitWindowsIntoSlots(data?.windows ?? [], day);
          return { slots, closed: closed && !slots.length, reason: slots.length ? null : reason };
        })
      );
  }

  /** Build 30-minute pickup/delivery slots from open/close windows. */
  private splitWindowsIntoSlots(
    windows: Array<{ opens_at: string; closes_at: string }>,
    day: string
  ): AvailabilitySlot[] {
    const out: AvailabilitySlot[] = [];
    const now = new Date();
    for (const w of windows) {
      const open = this.parseMinutes(w.opens_at);
      const close = this.parseMinutes(w.closes_at);
      if (open == null || close == null || close <= open) {
        continue;
      }
      for (let m = open; m + 30 <= close; m += 30) {
        const startH = String(Math.floor(m / 60)).padStart(2, '0');
        const startM = String(m % 60).padStart(2, '0');
        const endMin = m + 30;
        const endH = String(Math.floor(endMin / 60)).padStart(2, '0');
        const endM = String(endMin % 60).padStart(2, '0');
        const starts = `${day}T${startH}:${startM}:00`;
        // Skip past slots for today
        if (day === now.toISOString().slice(0, 10) && new Date(starts).getTime() < now.getTime() - 5 * 60 * 1000) {
          continue;
        }
        out.push(
          this.normalizeSlot(
            {
              starts_at: `${startH}:${startM}`,
              ends_at: `${endH}:${endM}`,
              label: `${startH}:${startM} – ${endH}:${endM}`,
            },
            day
          )
        );
      }
    }
    return out;
  }

  private parseMinutes(value: string | undefined): number | null {
    if (!value) {
      return null;
    }
    const m = String(value).trim().match(/(\d{1,2}):(\d{2})/);
    if (!m) {
      return null;
    }
    return Number(m[1]) * 60 + Number(m[2]);
  }

  /** API may return HH:MM only; DatePipe needs a full datetime. */
  private normalizeSlot(
    raw: Partial<AvailabilitySlot> & {
      capacity?: number;
      booked_count?: number;
      remaining?: number;
    },
    day: string
  ): AvailabilitySlot {
    const starts = this.toDateTime(raw.starts_at, day);
    const ends = this.toDateTime(raw.ends_at, day);
    const startLabel = this.timeLabel(raw.starts_at) || this.timeLabel(starts);
    const endLabel = this.timeLabel(raw.ends_at) || this.timeLabel(ends);
    const remaining =
      raw.capacity_left ??
      raw.remaining ??
      (raw.capacity != null && raw.booked_count != null
        ? Math.max(0, raw.capacity - raw.booked_count)
        : undefined);

    return {
      starts_at: starts,
      ends_at: ends,
      label: raw.label || (startLabel && endLabel ? `${startLabel} – ${endLabel}` : startLabel),
      capacity_left: remaining,
    };
  }

  private toDateTime(value: string | undefined, day: string): string {
    if (!value) {
      return `${day}T00:00:00`;
    }
    const v = String(value).trim();
    // Already ISO / datetime
    if (/^\d{4}-\d{2}-\d{2}/.test(v) || v.includes('T')) {
      return v.length === 10 ? `${v}T00:00:00` : v;
    }
    // HH:MM or HH:MM:SS
    if (/^\d{1,2}:\d{2}/.test(v)) {
      const parts = v.split(':');
      const hh = parts[0].padStart(2, '0');
      const mm = (parts[1] || '00').padStart(2, '0');
      const ss = (parts[2] || '00').padStart(2, '0');
      return `${day}T${hh}:${mm}:${ss}`;
    }
    return v;
  }

  private timeLabel(value: string | undefined): string {
    if (!value) {
      return '';
    }
    const v = String(value).trim();
    const m = v.match(/(\d{1,2}:\d{2})/);
    return m ? m[1] : '';
  }
}
