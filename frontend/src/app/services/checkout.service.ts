import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import {
  CheckoutPayload,
  FulfillmentMethod,
  PaymentMethod,
} from '../models/order.model';
import { TableSessionService } from './table-session.service';

export interface CheckoutDraft {
  step: number;
  fulfillment_method: FulfillmentMethod | null;
  payment_method: PaymentMethod | null;
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  customer_notes: string;
  scheduled_for: string | null;
  address: {
    street: string;
    street_number: string;
    city: string;
    province: string;
    postal_code: string;
    notes: string;
  };
  coupon_code: string;
  accept_terms: boolean;
  zoneFee: number;
  zoneMinOrder: number;
  addressServiceable: boolean | null;
  idempotency_key: string;
}

const STORAGE_KEY = 'che_pizza_checkout_draft';

@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly draftSubject = new BehaviorSubject<CheckoutDraft>(this.load());
  readonly draft$ = this.draftSubject.asObservable();

  constructor(private readonly tableSession: TableSessionService) {}

  get draft(): CheckoutDraft {
    return this.draftSubject.value;
  }

  patch(partial: Partial<CheckoutDraft>): void {
    const next = { ...this.draft, ...partial };
    this.draftSubject.next(next);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  reset(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    this.draftSubject.next(this.fresh());
  }

  toPayload(): CheckoutPayload {
    const d = this.draft;
    return {
      fulfillment_method: d.fulfillment_method!,
      payment_method: d.payment_method!,
      guest_name: d.guest_name,
      guest_email: d.guest_email,
      guest_phone: d.guest_phone,
      customer_notes: d.customer_notes || undefined,
      table_number: this.tableSession.tableNumber,
      scheduled_for: d.scheduled_for,
      address:
        d.fulfillment_method === 'delivery'
          ? {
              street: d.address.street,
              civic: d.address.street_number || undefined,
              city: d.address.city,
              province: d.address.province || undefined,
              postal_code: d.address.postal_code,
              notes: d.address.notes || undefined,
            }
          : null,
      coupon_code: d.coupon_code || null,
      accept_terms: d.accept_terms,
      idempotency_key: d.idempotency_key,
    };
  }

  private load(): CheckoutDraft {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...this.fresh(), ...JSON.parse(raw) };
      }
    } catch {
      /* ignore */
    }
    return this.fresh();
  }

  private fresh(): CheckoutDraft {
    return {
      step: 1,
      fulfillment_method: null,
      payment_method: null,
      guest_name: '',
      guest_email: '',
      guest_phone: '',
      customer_notes: '',
      scheduled_for: null,
      address: {
        street: '',
        street_number: '',
        city: '',
        province: '',
        postal_code: '',
        notes: '',
      },
      coupon_code: '',
      accept_terms: false,
      zoneFee: 0,
      zoneMinOrder: 0,
      addressServiceable: null,
      idempotency_key: crypto.randomUUID(),
    };
  }
}
