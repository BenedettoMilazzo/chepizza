import { Component, OnInit } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { AdminCustomer } from '../../../models/admin.model';
import { extractErrorMessage, money, statusBadgeClass, statusLabel } from '../admin-utils';

@Component({
  selector: 'app-admin-customer-detail',
  templateUrl: './customer-detail.component.html',
  styleUrls: ['./customer-detail.component.scss'],
})
export class CustomerDetailComponent implements OnInit {
  loading = true;
  saving = false;
  editing = false;
  error: string | null = null;
  success: string | null = null;
  customer: AdminCustomer | null = null;

  readonly money = money;
  readonly statusLabel = statusLabel;
  readonly statusBadgeClass = statusBadgeClass;

  readonly form = this.fb.group({
    first_name: [''],
    last_name: [''],
    email: [''],
    phone: [''],
    phone_mobile: [''],
    codice_fiscale: [''],
    date_of_birth: [''],
    company_name: [''],
    vat_number: [''],
    pec: [''],
    sdi_code: [''],
    marketing_opt_in: [false],
    notes: [''],
  });

  constructor(
    private readonly admin: AdminService,
    private readonly route: ActivatedRoute,
    private readonly fb: FormBuilder,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.loading = false;
      this.error = 'Cliente non valido.';
      return;
    }
    this.load(id);
  }

  load(id: number): void {
    this.loading = true;
    this.error = null;
    this.admin.getCustomer(id).subscribe({
      next: (c) => {
        this.customer = c;
        this.patchForm(c);
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Cliente non trovato.');
      },
    });
  }

  startEdit(): void {
    if (!this.customer) return;
    this.patchForm(this.customer);
    this.editing = true;
    this.success = null;
    this.error = null;
  }

  cancelEdit(): void {
    if (this.customer) this.patchForm(this.customer);
    this.editing = false;
    this.error = null;
  }

  save(): void {
    if (!this.customer || this.saving) return;
    this.saving = true;
    this.error = null;
    this.success = null;
    const v = this.form.getRawValue();
    this.admin
      .updateCustomer(this.customer.id, {
        first_name: v.first_name || null,
        last_name: v.last_name || null,
        email: v.email || undefined,
        phone: v.phone || null,
        phone_mobile: v.phone_mobile || null,
        codice_fiscale: v.codice_fiscale || null,
        date_of_birth: v.date_of_birth || null,
        company_name: v.company_name || null,
        vat_number: v.vat_number || null,
        pec: v.pec || null,
        sdi_code: v.sdi_code || null,
        marketing_opt_in: !!v.marketing_opt_in,
        notes: v.notes || null,
      })
      .subscribe({
        next: (c) => {
          this.customer = { ...this.customer!, ...c };
          this.patchForm(this.customer);
          this.saving = false;
          this.editing = false;
          this.success = 'Anagrafica aggiornata.';
          this.notify.success('Anagrafica aggiornata.');
        },
        error: (err) => {
          this.saving = false;
          this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
          this.notify.error(this.error);
        },
      });
  }

  displayName(c: AdminCustomer): string {
    const parts = [c.first_name, c.last_name].filter(Boolean);
    return parts.length ? parts.join(' ') : c.name;
  }

  formatAddress(a: NonNullable<AdminCustomer['addresses']>[number]): string {
    const line1 = [a.street, a.street_number].filter(Boolean).join(' ');
    const line2 = [a.postal_code, a.city, a.province].filter(Boolean).join(' ');
    return [line1, line2].filter(Boolean).join(', ') || '—';
  }

  private patchForm(c: AdminCustomer): void {
    this.form.patchValue({
      first_name: c.first_name || '',
      last_name: c.last_name || '',
      email: c.email || '',
      phone: c.phone || '',
      phone_mobile: c.phone_mobile || '',
      codice_fiscale: c.codice_fiscale || '',
      date_of_birth: c.date_of_birth || '',
      company_name: c.company_name || '',
      vat_number: c.vat_number || '',
      pec: c.pec || '',
      sdi_code: c.sdi_code || '',
      marketing_opt_in: !!c.marketing_opt_in,
      notes: c.notes || '',
    });
  }
}
