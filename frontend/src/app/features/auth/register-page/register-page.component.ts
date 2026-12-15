import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { GoogleAuthService } from '../../../services/google-auth.service';
import { RecaptchaService } from '../../../services/recaptcha.service';

@Component({
  selector: 'app-register-page',
  templateUrl: './register-page.component.html',
  styleUrls: ['./register-page.component.scss'],
})
export class RegisterPageComponent implements OnInit {
  @ViewChild('googleBtn') googleBtn?: ElementRef<HTMLElement>;

  submitting = false;
  error: string | null = null;
  googleEnabled: boolean | null = null;
  recaptchaEnabled = false;
  private returnUrl = '/';
  private googleMounted = false;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    password: ['', [Validators.required, Validators.minLength(8)]],
    password_confirmation: ['', [Validators.required]],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly recaptcha: RecaptchaService,
    private readonly googleAuth: GoogleAuthService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const raw = this.route.snapshot.queryParamMap.get('returnUrl');
    this.returnUrl = raw && raw.startsWith('/') ? raw : '/';
    void this.recaptcha.ensureConfigured().then(() => {
      this.recaptchaEnabled = this.recaptcha.isEnabled();
    });
    void this.mountGoogle();
  }

  private async mountGoogle(): Promise<void> {
    if (this.googleMounted) {
      return;
    }
    const cfg = await this.googleAuth.getConfig();
    this.googleEnabled = cfg.enabled;
    this.cdr.detectChanges();
    if (!cfg.enabled) {
      return;
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const host = this.googleBtn?.nativeElement;
    if (!host) {
      this.googleEnabled = false;
      return;
    }
    try {
      const ok = await this.googleAuth.renderButton(host, (idToken) => {
        void this.handleGoogle(idToken);
      });
      this.googleMounted = ok;
      if (!ok) {
        this.googleEnabled = false;
      }
    } catch {
      this.googleEnabled = false;
    }
  }

  submit(): void {
    if (this.form.invalid || this.submitting) {
      this.form.markAllAsTouched();
      if (this.form.invalid) {
        this.error = 'Controlla i campi evidenziati.';
      }
      return;
    }
    const v = this.form.getRawValue();
    if (v.password !== v.password_confirmation) {
      this.error = 'Le password non coincidono.';
      return;
    }
    this.submitting = true;
    this.error = null;

    void (async () => {
      try {
        const recaptchaToken = await this.recaptcha.execute('register');
        this.auth.register({ ...v, recaptcha_token: recaptchaToken }).subscribe({
          next: () => {
            this.submitting = false;
            void this.router.navigateByUrl(this.auth.resolvePostLoginUrl(this.returnUrl));
          },
          error: (err) => this.onAuthError(err),
        });
      } catch {
        this.submitting = false;
        this.error = 'Verifica reCAPTCHA non riuscita. Ricarica la pagina e riprova.';
      }
    })();
  }

  private async handleGoogle(idToken: string): Promise<void> {
    if (this.submitting) {
      return;
    }
    this.submitting = true;
    this.error = null;
    try {
      const recaptchaToken = await this.recaptcha.execute('google_login');
      this.auth.loginWithGoogle(idToken, recaptchaToken).subscribe({
        next: () => {
          this.submitting = false;
          void this.router.navigateByUrl(this.auth.resolvePostLoginUrl(this.returnUrl));
        },
        error: (err) => this.onAuthError(err),
      });
    } catch {
      this.submitting = false;
      this.error = 'Registrazione Google non riuscita. Riprova.';
    }
  }

  private onAuthError(err: any): void {
    this.submitting = false;
    this.error =
      err?.error?.errors?.recaptcha_token?.[0] ||
      err?.error?.message ||
      (err?.error?.errors ? Object.values(err.error.errors).flat().join(' ') : null) ||
      'Registrazione non riuscita.';
  }
}
