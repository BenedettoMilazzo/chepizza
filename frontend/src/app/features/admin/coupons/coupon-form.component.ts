import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { extractErrorMessage } from '../admin-utils';

@Component({
  selector: 'app-admin-coupon-form',
  templateUrl: './coupon-form.component.html',
  styleUrls: ['./coupon-form.component.scss'],
})
export class CouponFormComponent implements OnInit {
  loading = false;
  saving = false;
  error: string | null = null;
  couponId: number | null = null;

  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(40)]],
    name: ['', [Validators.required, Validators.maxLength(120)]],
    type: ['percent' as 'percent' | 'fixed', Validators.required],
    value: [10, [Validators.required, Validators.min(0)]],
    min_order_amount: [null as number | null],
    max_uses: [null as number | null],
    max_uses_per_user: [null as number | null],
    starts_at: [''],
    ends_at: [''],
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
    return this.couponId != null;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam && idParam !== 'nuovo') {
      this.couponId = Number(idParam);
      this.loading = true;
      this.admin.getCoupon(this.couponId).subscribe({
        next: (c) => {
          this.form.patchValue({
            code: c.code,
            name: c.name,
            type: (c.type === 'fixed' ? 'fixed' : 'percent') as 'percent' | 'fixed',
            value: Number(c.value),
            min_order_amount: c.min_order_amount != null ? Number(c.min_order_amount) : null,
            max_uses: c.max_uses,
            max_uses_per_user: c.max_uses_per_user,
            starts_at: c.starts_at ? c.starts_at.substring(0, 16) : '',
            ends_at: c.ends_at ? c.ends_at.substring(0, 16) : '',
            is_active: c.is_active,
          });
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.error = extractErrorMessage(err, 'Coupon non trovato.');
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
    const payload = {
      code: raw.code.trim().toUpperCase(),
      name: raw.name,
      type: raw.type,
      value: raw.value,
      min_order_amount: raw.min_order_amount,
      max_uses: raw.max_uses,
      max_uses_per_user: raw.max_uses_per_user,
      starts_at: raw.starts_at || null,
      ends_at: raw.ends_at || null,
      is_active: raw.is_active,
    };
    const wasEdit = this.isEdit;
    const req = wasEdit
      ? this.admin.updateCoupon(this.couponId!, payload)
      : this.admin.createCoupon(payload);

    req.subscribe({
      next: () => {
        this.saving = false;
        this.notify.success(wasEdit ? 'Coupon aggiornato.' : 'Coupon creato.');
        this.router.navigateByUrl('/admin/coupon');
      },
      error: (err) => {
        this.saving = false;
        this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
        this.notify.error(this.error);
      },
    });
  }
}
