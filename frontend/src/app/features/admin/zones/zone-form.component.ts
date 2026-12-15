import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { extractErrorMessage } from '../admin-utils';

@Component({
  selector: 'app-admin-zone-form',
  templateUrl: './zone-form.component.html',
  styleUrls: ['./zone-form.component.scss'],
})
export class ZoneFormComponent implements OnInit {
  loading = false;
  saving = false;
  error: string | null = null;
  zoneId: number | null = null;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    type: ['postal_codes'],
    postal_codes_text: [''],
    min_order_amount: [0, [Validators.required, Validators.min(0)]],
    delivery_fee: [0, [Validators.required, Validators.min(0)]],
    sort_order: [0],
    is_active: [true],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly admin: AdminService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly notify: NotifyService
  ) {}

  get isEdit(): boolean {
    return this.zoneId != null;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam && idParam !== 'nuovo') {
      this.zoneId = Number(idParam);
      this.loading = true;
      this.admin.getZone(this.zoneId).subscribe({
        next: (z) => {
          this.form.patchValue({
            name: z.name,
            type: z.type || 'postal_codes',
            postal_codes_text: (z.postal_codes || []).join(', '),
            min_order_amount: Number(z.min_order_amount),
            delivery_fee: Number(z.delivery_fee),
            sort_order: z.sort_order,
            is_active: z.is_active,
          });
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.error = extractErrorMessage(err, 'Zona non trovata.');
        },
      });
    }
  }

  submit(): void {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      if (this.form.invalid) {
        this.notify.warning('Controlla i campi obbligatori.');
      }
      return;
    }
    this.saving = true;
    this.error = null;
    const raw = this.form.getRawValue();
    const postal_codes = raw.postal_codes_text
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: raw.name,
      type: raw.type,
      postal_codes,
      min_order_amount: raw.min_order_amount,
      delivery_fee: raw.delivery_fee,
      sort_order: raw.sort_order,
      is_active: raw.is_active,
    };
    const wasEdit = this.isEdit;
    const req = wasEdit
      ? this.admin.updateZone(this.zoneId!, payload)
      : this.admin.createZone(payload);

    req.subscribe({
      next: () => {
        this.saving = false;
        this.notify.success(wasEdit ? 'Zona aggiornata.' : 'Zona creata.');
        this.router.navigateByUrl('/admin/zone-consegna');
      },
      error: (err) => {
        this.saving = false;
        this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
        this.notify.error(this.error);
      },
    });
  }
}
