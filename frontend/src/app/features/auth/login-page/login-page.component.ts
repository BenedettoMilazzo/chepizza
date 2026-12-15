import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { GoogleAuthService } from '../../../services/google-auth.service';
import { RecaptchaService } from '../../../services/recaptcha.service';

@Component({
  selector: 'app-login-page',
  templateUrl: './login-page.component.html',
  styleUrls: ['./login-page.component.scss'],
})
export class LoginPageComponent implements OnInit {
  @ViewChild('googleBtn') googleBtn?: ElementRef<HTMLElement>;

  submitting = false;
  error: string | null = null;
  /** Show password in clear text when true. */
  showPassword = false;
  /** null = loading config; true/false after settings resolve */
  googleEnabled: boolean | null = null;
  recaptchaEnabled = false;
  private returnUrl = '/';
  private googleMounted = false;

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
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

    if (this.auth.isAuthenticated && this.auth.currentUser) {
      void this.router.navigateByUrl(this.auth.resolvePostLoginUrl(this.returnUrl));
      return;
    }

    if (this.auth.isAuthenticated && !this.auth.currentUser) {
      this.auth.me().subscribe({
        next: (u) => {
          if (u) {
            void this.router.navigateByUrl(this.auth.resolvePostLoginUrl(this.returnUrl));
          }
        },
        error: () => undefined,
      });
    }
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
    // Host is created by *ngIf after detectChanges; wait one tick for ViewChild.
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

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  submit(): void {
    if (this.form.invalid || this.submitting) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting = true;
    this.error = null;
    const { email, password } = this.form.getRawValue();

    void (async () => {
      try {
        const recaptchaToken = await this.recaptcha.execute('login');
        this.auth.login({ email, password, recaptcha_token: recaptchaToken }).subscribe({
          next: (payload) => this.onAuthSuccess(payload.user),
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
        next: (payload) => this.onAuthSuccess(payload.user),
        error: (err) => this.onAuthError(err),
      });
    } catch {
      this.submitting = false;
      this.error = 'Accesso Google non riuscito. Riprova.';
    }
  }

  private onAuthSuccess(_user: { role?: string } | null): void {
    this.submitting = false;
    void this.router.navigateByUrl(this.auth.resolvePostLoginUrl(this.returnUrl));
  }

  private onAuthError(err: any): void {
    this.submitting = false;
    this.error =
      err?.error?.errors?.recaptcha_token?.[0] ||
      err?.error?.errors?.email?.[0] ||
      err?.error?.errors?.id_token?.[0] ||
      err?.error?.message ||
      'Accesso non riuscito. Controlla le credenziali.';
  }
}
