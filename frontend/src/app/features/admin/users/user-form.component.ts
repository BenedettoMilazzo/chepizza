import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminService, AdminUserPayload } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { extractErrorMessage } from '../admin-utils';

@Component({
  selector: 'app-admin-user-form',
  templateUrl: './user-form.component.html',
  styleUrls: ['./user-form.component.scss'],
})
export class UserFormComponent implements OnInit {
  id: number | null = null;
  loading = false;
  saving = false;
  error: string | null = null;
  isStoreUser = false;

  readonly roles = [
    { value: 'admin', label: 'Admin' },
    { value: 'editor', label: 'Editor' },
    { value: 'rider', label: 'Rider' },
    { value: 'pizzaiolo', label: 'Pizzaiolo' },
    { value: 'user', label: 'User (cliente)' },
  ];

  readonly form = this.fb.nonNullable.group({
    name: [''],
    first_name: [''],
    last_name: [''],
    email: ['', [Validators.required, Validators.email]],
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
    role: ['editor', Validators.required],
    password: [''],
    password_confirmation: [''],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  get isNew(): boolean {
    return this.id === null;
  }

  ngOnInit(): void {
    const raw = this.route.snapshot.paramMap.get('id');
    if (raw && raw !== 'nuovo') {
      this.id = Number(raw);
      this.loading = true;
      this.admin.getUser(this.id).subscribe({
        next: (u) => {
          this.isStoreUser = u.role === 'user' || u.role === 'customer';
          this.form.patchValue({
            name: u.name || '',
            first_name: u.first_name || '',
            last_name: u.last_name || '',
            email: u.email,
            phone: u.phone || '',
            phone_mobile: u.phone_mobile || '',
            codice_fiscale: u.codice_fiscale || '',
            date_of_birth: u.date_of_birth || '',
            company_name: u.company_name || '',
            vat_number: u.vat_number || '',
            pec: u.pec || '',
            sdi_code: u.sdi_code || '',
            marketing_opt_in: !!u.marketing_opt_in,
            notes: u.notes || '',
            role: u.role === 'customer' ? 'user' : u.role,
            password: '',
            password_confirmation: '',
          });
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.error = extractErrorMessage(err, 'Utente non trovato.');
        },
      });
    } else {
      this.form.controls.password.setValidators([Validators.required, Validators.minLength(8)]);
      this.form.controls.password_confirmation.setValidators([Validators.required]);
      this.form.controls.password.updateValueAndValidity();
      this.form.controls.password_confirmation.updateValueAndValidity();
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
    const v = this.form.getRawValue();
    if (v.password && v.password !== v.password_confirmation) {
      this.error = 'Le password non coincidono.';
      this.notify.warning(this.error);
      return;
    }
    this.saving = true;
    this.error = null;

    const payload: AdminUserPayload = {
      name: v.name || undefined,
      first_name: v.first_name || null,
      last_name: v.last_name || null,
      email: v.email,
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
      role: v.role,
    };
    if (v.password) {
      payload.password = v.password;
      payload.password_confirmation = v.password_confirmation;
    }

    const wasNew = this.isNew;
    const req$ = wasNew ? this.admin.createUser(payload) : this.admin.updateUser(this.id!, payload);

    req$.subscribe({
      next: () => {
        this.saving = false;
        this.notify.success(wasNew ? 'Utente creato.' : 'Utente aggiornato.');
        this.router.navigateByUrl('/admin/utenti');
      },
      error: (err) => {
        this.saving = false;
        this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
        this.notify.error(this.error);
      },
    });
  }
}
