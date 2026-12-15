import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Subscription, merge } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import {
  FloorPlanTable,
  ReservationService,
} from '../../services/reservation.service';
import { RecaptchaService } from '../../services/recaptcha.service';
import { NotifyService } from '../../services/notify.service';
import { LanguageService } from '../../services/language.service';
import { extractErrorMessage } from '../admin/admin-utils';
import { resolveMediaUrl } from '../../utils/media-url';

@Component({
  selector: 'app-reservation-page',
  templateUrl: './reservation-page.component.html',
  styleUrls: ['./reservation-page.component.scss'],
})
export class ReservationPageComponent implements OnInit, OnDestroy {
  submitting = false;
  done = false;
  error: string | null = null;

  floorPlanUrl: string | null = null;
  floorTables: FloorPlanTable[] = [];
  selectedTableId: number | null = null;
  floorLoading = true;

  readonly slots: { value: string; labelKey: string }[] = [
    { value: '19:00', labelKey: 'book.slot_19' },
    { value: '21:00', labelKey: 'book.slot_21' },
  ];

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.email, Validators.maxLength(190)]],
    phone: ['', [Validators.required, Validators.maxLength(40)]],
    date: ['', Validators.required],
    time: ['19:00', Validators.required],
    guests: [2, [Validators.required, Validators.min(1), Validators.max(20)]],
    notes: [''],
    privacy: [false, Validators.requiredTrue],
  });

  private sub?: Subscription;

  constructor(
    private readonly fb: FormBuilder,
    private readonly reservations: ReservationService,
    private readonly recaptcha: RecaptchaService,
    private readonly notify: NotifyService,
    private readonly i18n: LanguageService
  ) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    this.form.patchValue({ date: tomorrow.toISOString().slice(0, 10) });
  }

  ngOnInit(): void {
    this.loadFloorPlan();
    this.sub = merge(
      this.form.controls.date.valueChanges.pipe(distinctUntilChanged()),
      this.form.controls.time.valueChanges.pipe(distinctUntilChanged())
    )
      .pipe(debounceTime(150))
      .subscribe(() => this.loadFloorPlan());

    this.sub.add(
      this.form.controls.guests.valueChanges
        .pipe(distinctUntilChanged(), debounceTime(100))
        .subscribe(() => this.syncSelectionWithGuests())
    );
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get minDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  get guests(): number {
    return Number(this.form.controls.guests.value) || 0;
  }

  get selectedTable(): FloorPlanTable | null {
    if (this.selectedTableId == null) {
      return null;
    }
    return this.floorTables.find((t) => t.id === this.selectedTableId) || null;
  }

  get showFloorMap(): boolean {
    return !!this.floorPlanUrl && this.floorTables.length > 0;
  }

  /** Free tables that also fit the selected party size. */
  get selectableCount(): number {
    return this.floorTables.filter((t) => this.isSelectable(t)).length;
  }

  get availableCount(): number {
    return this.selectableCount;
  }

  isBooked(t: FloorPlanTable): boolean {
    return t.available === false;
  }

  fitsGuests(t: FloorPlanTable): boolean {
    return (t.seats || 0) >= this.guests;
  }

  isSelectable(t: FloorPlanTable): boolean {
    return !this.isBooked(t) && this.fitsGuests(t);
  }

  loadFloorPlan(): void {
    const date = this.form.controls.date.value;
    const time = this.form.controls.time.value;
    this.floorLoading = true;
    this.reservations.getFloorPlan(date && time ? { date, time } : undefined).subscribe({
      next: (data) => {
        this.floorPlanUrl = data.floor_plan_url ? resolveMediaUrl(data.floor_plan_url) : null;
        this.floorTables = (data.tables || []).map((t) => ({
          ...t,
          available: t.available !== false,
        }));
        this.syncSelectionWithGuests();
        this.floorLoading = false;
      },
      error: () => {
        this.floorLoading = false;
        this.floorPlanUrl = null;
        this.floorTables = [];
      },
    });
  }

  private syncSelectionWithGuests(): void {
    if (this.selectedTableId == null) {
      return;
    }
    const t = this.floorTables.find((x) => x.id === this.selectedTableId);
    if (!t || !this.isSelectable(t)) {
      this.selectedTableId = null;
    }
  }

  selectTable(t: FloorPlanTable): void {
    if (this.isBooked(t)) {
      this.notify.warning('Questo tavolo è già prenotato per la fascia scelta.');
      return;
    }
    if (!this.fitsGuests(t)) {
      this.notify.warning(
        `Il tavolo ${t.number} ha ${t.seats} posti: riduci i coperti o scegli un tavolo più grande.`
      );
      return;
    }
    if (this.selectedTableId === t.id) {
      this.selectedTableId = null;
      return;
    }
    this.selectedTableId = t.id;
  }

  clearTable(): void {
    this.selectedTableId = null;
  }

  markerStyle(t: FloorPlanTable): Record<string, string> {
    return {
      left: `${t.pos_x}%`,
      top: `${t.pos_y}%`,
    };
  }

  markerTitle(t: FloorPlanTable): string {
    if (this.isBooked(t)) {
      return 'Occupato';
    }
    if (!this.fitsGuests(t)) {
      return `Troppo piccolo · ${t.seats} posti`;
    }
    return `Tavolo ${t.number} · ${t.seats} posti`;
  }

  async submit(): Promise<void> {
    if (this.submitting || this.done) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify.warning('Controlla i campi obbligatori.');
      return;
    }
    if (this.selectedTableId == null) {
      this.notify.warning('Seleziona un tavolo libero sulla cartina.');
      return;
    }
    const selected = this.selectedTable;
    if (!selected || !this.isSelectable(selected)) {
      this.notify.warning('Questo tavolo non è più disponibile. Scegline un altro.');
      this.selectedTableId = null;
      this.loadFloorPlan();
      return;
    }
    this.submitting = true;
    this.error = null;
    const v = this.form.getRawValue();
    try {
      const token = await this.recaptcha.execute('reservation');
      this.reservations
        .create({
          name: v.name.trim(),
          email: v.email.trim() || null,
          phone: v.phone.trim(),
          date: v.date,
          time: v.time,
          guests: Number(v.guests) || 2,
          notes: v.notes.trim() || null,
          table_id: this.selectedTableId,
          privacy: true,
          recaptcha_token: token,
        })
        .subscribe({
          next: () => {
            this.submitting = false;
            // Toast first so it stays visible over the success state.
            this.notify.success(
              this.i18n.t('book.success_body', 'Ti contatteremo per confermare data e tavolo.'),
              this.i18n.t('book.success', 'Richiesta inviata'),
              {
                timeOut: 7000,
                extendedTimeOut: 2000,
                positionClass: 'toast-top-center',
                progressBar: true,
                closeButton: true,
                tapToDismiss: true,
              }
            );
            this.done = true;
          },
          error: (err) => {
            this.submitting = false;
            this.error =
              err?.error?.errors?.recaptcha_token?.[0] ||
              err?.error?.errors?.table_id?.[0] ||
              err?.error?.errors?.time?.[0] ||
              err?.error?.errors?.guests?.[0] ||
              extractErrorMessage(err, 'Invio prenotazione non riuscito.');
            this.notify.error(this.error || 'Invio prenotazione non riuscito.', 'Errore', {
              timeOut: 6000,
              positionClass: 'toast-top-center',
            });
            this.loadFloorPlan();
          },
        });
    } catch {
      this.submitting = false;
      this.error = 'Verifica anti-bot non riuscita. Ricarica e riprova.';
      this.notify.error(this.error, 'Errore', { positionClass: 'toast-top-center', timeOut: 6000 });
    }
  }
}
