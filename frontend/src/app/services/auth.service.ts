import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { ApiService } from './api.service';
import { AuthPayload, LoginRequest, RegisterRequest, User } from '../models';

const TOKEN_KEY = 'che_pizza_token';

const PANEL_ROLES = new Set(['admin', 'editor', 'rider', 'pizzaiolo', 'staff']);

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly currentUserSubject = new BehaviorSubject<User | null>(null);
  readonly currentUser$ = this.currentUserSubject.asObservable();

  private token: string | null = null;
  /** Generation counter so stale me()/logout responses cannot wipe a newer session. */
  private sessionGen = 0;

  constructor(private readonly api: ApiService) {
    this.token = sessionStorage.getItem(TOKEN_KEY);
    // Defer me() so HttpClient/interceptors finish DI (avoids NG0200 circular dependency).
    if (this.token) {
      queueMicrotask(() => {
        if (this.token) {
          this.me().subscribe({ error: () => undefined });
        }
      });
    }
  }

  getToken(): string | null {
    return this.token;
  }

  get currentUser(): User | null {
    return this.currentUserSubject.value;
  }

  get isAuthenticated(): boolean {
    return !!this.token;
  }

  isPanelUser(user: User | null = this.currentUser): boolean {
    if (!user?.role) {
      return false;
    }
    return PANEL_ROLES.has(String(user.role).toLowerCase());
  }

  login(payload: LoginRequest & { recaptcha_token?: string | null }): Observable<AuthPayload> {
    return this.api
      .post<AuthPayload>('/auth/login', { ...payload, device_name: payload.device_name ?? 'spa' })
      .pipe(
        map((res) => res.data),
        tap((data) => this.setSession(data))
      );
  }

  register(payload: RegisterRequest & { recaptcha_token?: string | null }): Observable<AuthPayload> {
    return this.api
      .post<AuthPayload>('/auth/register', { ...payload, device_name: payload.device_name ?? 'spa' })
      .pipe(
        map((res) => res.data),
        tap((data) => this.setSession(data))
      );
  }

  loginWithGoogle(idToken: string, recaptchaToken?: string | null): Observable<AuthPayload> {
    return this.api
      .post<AuthPayload>('/auth/google', {
        id_token: idToken,
        device_name: 'spa-google',
        recaptcha_token: recaptchaToken || undefined,
      })
      .pipe(
        map((res) => res.data),
        tap((data) => this.setSession(data))
      );
  }

  logout(): Observable<void> {
    const gen = this.sessionGen;
    if (!this.token) {
      this.clearSession(gen);
      return of(undefined);
    }
    return this.api.post<null>('/auth/logout').pipe(
      map(() => undefined),
      catchError(() => of(undefined)),
      tap(() => this.clearSession(gen))
    );
  }

  me(): Observable<User | null> {
    if (!this.token) {
      return of(null);
    }
    const gen = this.sessionGen;
    const tokenAtStart = this.token;
    return this.api.get<User>('/auth/me').pipe(
      map((res) => res.data),
      tap((user) => {
        if (gen !== this.sessionGen || this.token !== tokenAtStart) {
          return;
        }
        this.currentUserSubject.next(user);
      }),
      catchError((err) => {
        // Only wipe session if this request still matches the active token (avoid race after re-login).
        if (gen === this.sessionGen && this.token === tokenAtStart) {
          this.clearSession(gen);
        }
        return throwError(() => err);
      })
    );
  }

  /**
   * Single login post-routing:
   * - panel roles → dashboard (or a safe admin returnUrl)
   * - customers → account (or a safe public returnUrl; never /admin/*)
   */
  resolvePostLoginUrl(returnUrl: string): string {
    const url = returnUrl && returnUrl.startsWith('/') ? returnUrl : '/';
    const pathOnly = url.split('?')[0];
    const isAdminTarget = pathOnly === '/admin' || pathOnly.startsWith('/admin/');
    const isGeneric =
      pathOnly === '/' ||
      pathOnly === '/login' ||
      pathOnly === '/admin' ||
      pathOnly === '/admin/login';

    if (this.isPanelUser()) {
      if (isGeneric) {
        return '/admin/dashboard';
      }
      return url;
    }

    if (isAdminTarget) {
      return '/account';
    }
    if (isGeneric) {
      return '/account';
    }
    return url;
  }

  private setSession(data: AuthPayload): void {
    if (!data?.token || !data?.user) {
      throw new Error('Invalid auth payload');
    }
    this.sessionGen += 1;
    this.token = data.token;
    sessionStorage.setItem(TOKEN_KEY, data.token);
    this.currentUserSubject.next(data.user);
  }

  private clearSession(expectedGen?: number): void {
    if (expectedGen != null && expectedGen !== this.sessionGen) {
      return;
    }
    this.sessionGen += 1;
    this.token = null;
    sessionStorage.removeItem(TOKEN_KEY);
    this.currentUserSubject.next(null);
  }
}
