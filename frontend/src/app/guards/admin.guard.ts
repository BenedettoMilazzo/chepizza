import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router, UrlTree } from '@angular/router';
import { Observable, map, of, catchError } from 'rxjs';
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly router: Router
  ) {}

  canActivate(_route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Observable<boolean | UrlTree> | boolean | UrlTree {
    const loginRedirect = this.router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url },
    });
    const deniedRedirect = this.router.createUrlTree(['/account'], {
      queryParams: { denied: 'admin' },
    });

    if (!this.auth.isAuthenticated) {
      return loginRedirect;
    }

    const user = this.auth.currentUser;
    if (user) {
      return this.auth.isPanelUser(user) ? true : deniedRedirect;
    }

    return this.auth.me().pipe(
      map((u) => {
        if (u && this.auth.isPanelUser(u)) {
          return true;
        }
        if (this.auth.isAuthenticated && u && !this.auth.isPanelUser(u)) {
          return deniedRedirect;
        }
        return loginRedirect;
      }),
      catchError(() => of(loginRedirect))
    );
  }
}
