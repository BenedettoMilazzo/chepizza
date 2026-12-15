import { Injectable, Injector } from '@angular/core';
import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from '../services/auth.service';

const TOKEN_KEY = 'che_pizza_token';

/**
 * Lazy-resolves AuthService to avoid NG0200:
 * AuthInterceptor → AuthService → ApiService → HttpClient → HTTP_INTERCEPTORS.
 */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private readonly injector: Injector) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const token = this.resolveToken();
    if (!token) {
      return next.handle(req);
    }
    return next.handle(
      req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      })
    );
  }

  private resolveToken(): string | null {
    try {
      const auth = this.injector.get(AuthService, null);
      if (auth) {
        return auth.getToken();
      }
    } catch {
      /* AuthService not ready yet during DI bootstrap */
    }
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }
}
