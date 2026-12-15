import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { extractErrorMessage, slugify } from '../admin-utils';

@Component({
  selector: 'app-admin-category-form',
  templateUrl: './category-form.component.html',
  styleUrls: ['./category-form.component.scss'],
})
export class CategoryFormComponent implements OnInit {
  loading = false;
  saving = false;
  error: string | null = null;
  categoryId: number | null = null;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    slug: [''],
    description: [''],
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
    return this.categoryId != null;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam && idParam !== 'nuovo') {
      this.categoryId = Number(idParam);
      this.loading = true;
      this.admin.getCategory(this.categoryId).subscribe({
        next: (c) => {
          this.form.patchValue({
            name: c.name,
            slug: c.slug,
            description: c.description || '',
            sort_order: c.sort_order,
            is_active: c.is_active !== false,
          });
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.error = extractErrorMessage(err, 'Categoria non trovata.');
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
      ...raw,
      slug: raw.slug || slugify(raw.name),
      description: raw.description || null,
    };
    const wasEdit = this.isEdit;
    const req = wasEdit
      ? this.admin.updateCategory(this.categoryId!, payload)
      : this.admin.createCategory(payload);

    req.subscribe({
      next: () => {
        this.saving = false;
        this.notify.success(wasEdit ? 'Categoria aggiornata.' : 'Categoria creata.');
        this.router.navigateByUrl('/admin/categorie');
      },
      error: (err) => {
        this.saving = false;
        this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
        this.notify.error(this.error);
      },
    });
  }
}
