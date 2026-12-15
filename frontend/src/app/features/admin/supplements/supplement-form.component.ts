import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { extractErrorMessage, slugify } from '../admin-utils';

@Component({
  selector: 'app-admin-supplement-form',
  templateUrl: './supplement-form.component.html',
  styleUrls: ['./supplement-form.component.scss'],
})
export class SupplementFormComponent implements OnInit {
  loading = false;
  saving = false;
  error: string | null = null;
  supplementId: number | null = null;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(160)]],
    slug: [''],
    description: [''],
    price: [0, [Validators.required, Validators.min(0)]],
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
    return this.supplementId != null;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam && idParam !== 'nuovo') {
      this.supplementId = Number(idParam);
      this.loading = true;
      this.admin.getSupplement(this.supplementId).subscribe({
        next: (s) => {
          this.form.patchValue({
            name: s.name,
            slug: s.slug,
            description: s.description || '',
            price: Number(s.price),
            sort_order: s.sort_order,
            is_active: s.is_active !== false,
          });
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.error = extractErrorMessage(err, 'Supplemento non trovato.');
        },
      });
    }
  }

  onNameBlur(): void {
    if (!this.form.controls.slug.value && this.form.controls.name.value) {
      this.form.controls.slug.setValue(slugify(this.form.controls.name.value));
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
      name: raw.name.trim(),
      slug: raw.slug || slugify(raw.name),
      description: raw.description || null,
      price: raw.price,
      sort_order: raw.sort_order,
      is_active: raw.is_active,
    };
    const wasEdit = this.isEdit;
    const req = wasEdit
      ? this.admin.updateSupplement(this.supplementId!, payload)
      : this.admin.createSupplement(payload);

    req.subscribe({
      next: () => {
        this.saving = false;
        this.notify.success(wasEdit ? 'Supplemento aggiornato.' : 'Supplemento creato.');
        this.router.navigateByUrl('/admin/supplementi');
      },
      error: (err) => {
        this.saving = false;
        this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
        this.notify.error(this.error);
      },
    });
  }
}
