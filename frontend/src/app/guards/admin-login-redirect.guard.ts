import { Component, Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, UrlTree } from '@angular/router';

/**
 * Bookmark-safe alias: /admin/login → /login preserving query params (returnUrl).
 */
@Injectable({ providedIn: 'root' })
export class AdminLoginRedirectGuard implements CanActivate {
  constructor(private readonly router: Router) {}

  canActivate(route: ActivatedRouteSnapshot): UrlTree {
    return this.router.createUrlTree(['/login'], {
      queryParams: route.queryParams,
    });
  }
}

/** Host route target; navigation is always replaced by AdminLoginRedirectGuard. */
@Component({
  standalone: true,
  template: '',
})
export class AdminLoginRedirectComponent {}

