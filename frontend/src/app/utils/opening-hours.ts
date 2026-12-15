import { OpeningHour } from '../models';

export const OPENING_DAY_LABELS = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
export const OPENING_DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

function sliceTime(value?: string | null): string {
  return (value || '').slice(0, 5);
}

/** Full week lines for footer / contatti (Mon→Sun display order). */
export function formatOpeningHoursWeek(hours: OpeningHour[] | null | undefined): string[] {
  if (!hours?.length) {
    return ['Consultare il menu per gli orari'];
  }
  const byDay = new Map<number, OpeningHour>();
  for (const row of hours) {
    byDay.set(Number(row.day_of_week), row);
  }
  // Display Mon(1) … Sat(6), Sun(0)
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order.map((d) => {
    const row = byDay.get(d);
    const label = OPENING_DAY_SHORT[d];
    if (!row || row.is_closed) {
      return `${label}: chiuso`;
    }
    return `${label}: ${sliceTime(row.opens_at)}–${sliceTime(row.closes_at)}`;
  });
}

export function formatTodayHoursLabel(hours: OpeningHour[] | null | undefined, fallback = 'Oggi 18:45–23:30'): string {
  if (!hours?.length) {
    return fallback;
  }
  const today = new Date().getDay();
  const row = hours.find((h) => Number(h.day_of_week) === today);
  if (!row) {
    return fallback;
  }
  if (row.is_closed) {
    return `Oggi (${OPENING_DAY_SHORT[today]}) chiuso`;
  }
  return `Oggi ${sliceTime(row.opens_at)}–${sliceTime(row.closes_at)}`;
}
