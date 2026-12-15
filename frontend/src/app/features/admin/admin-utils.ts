import { OrderStatusValue } from '../../models/admin.model';

const STATUS_LABELS: Record<string, string> = {
  pending_payment: 'In attesa pagamento',
  confirmed: 'Confermato',
  preparing: 'In preparazione',
  ready: 'Pronto',
  out_for_delivery: 'In consegna',
  completed: 'Completato',
  cancelled: 'Annullato',
  failed_payment: 'Pagamento fallito',
};

const TRANSITIONS: Record<string, string[]> = {
  pending_payment: ['confirmed', 'failed_payment', 'cancelled'],
  failed_payment: ['pending_payment', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready'],
  ready: ['out_for_delivery', 'completed'],
  out_for_delivery: ['completed'],
};

/** Destination statuses each panel role may set (intersected with machine). */
const ROLE_TARGETS: Record<string, string[] | null> = {
  admin: null,
  editor: null,
  staff: null,
  pizzaiolo: ['preparing', 'ready', 'out_for_delivery', 'completed'],
  rider: ['out_for_delivery', 'completed'],
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] || status;
}

export function allowedNextStatuses(
  status: string,
  fulfillmentMethod?: string | null,
  fromApi?: string[] | null,
  role?: string | null
): string[] {
  if (fromApi && fromApi.length) {
    return fromApi;
  }
  let next = [...(TRANSITIONS[status] || [])];
  if (status === 'ready' && fulfillmentMethod === 'pickup') {
    next = next.filter((s) => s !== 'out_for_delivery');
  }
  const roleKey = (role || '').toLowerCase();
  if (roleKey && Object.prototype.hasOwnProperty.call(ROLE_TARGETS, roleKey)) {
    const targets = ROLE_TARGETS[roleKey];
    if (Array.isArray(targets)) {
      next = next.filter((s) => targets.includes(s));
    }
    if (roleKey === 'rider' && fulfillmentMethod !== 'delivery') {
      return [];
    }
  }
  return next;
}

export function statusBadgeClass(status: string): string {
  switch (status as OrderStatusValue) {
    case 'confirmed':
    case 'preparing':
      return 'bg-warning text-dark';
    case 'ready':
    case 'out_for_delivery':
      return 'bg-info text-dark';
    case 'completed':
      return 'bg-success';
    case 'cancelled':
    case 'failed_payment':
      return 'bg-danger';
    default:
      return 'bg-secondary';
  }
}

export function money(value: number | string | null | undefined): string {
  const n = typeof value === 'string' ? parseFloat(value) : value ?? 0;
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(Number.isFinite(n) ? n : 0);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function extractErrorMessage(err: unknown, fallback = 'Operazione non riuscita.'): string {
  const e = err as { error?: { message?: string; errors?: Record<string, string[]> | string[] } };
  if (e?.error?.message) {
    return e.error.message;
  }
  const errors = e?.error?.errors;
  if (errors && typeof errors === 'object' && !Array.isArray(errors)) {
    const first = Object.values(errors)[0];
    if (Array.isArray(first) && first[0]) {
      return first[0];
    }
  }
  return fallback;
}
