import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { WishlistService } from '../../../services/wishlist.service';
import { User } from '../../../models';

@Component({
  selector: 'app-account-hub',
  templateUrl: './account-hub.component.html',
  styleUrls: ['./account-hub.component.scss'],
})
export class AccountHubComponent implements OnInit, OnDestroy {
  user: User | null = null;
  wishlistCount = 0;
  private subs = new Subscription();

  constructor(
    private readonly auth: AuthService,
    private readonly wishlist: WishlistService
  ) {}

  ngOnInit(): void {
    this.subs.add(this.auth.currentUser$.subscribe((u) => (this.user = u)));
    this.subs.add(this.wishlist.itemCount$.subscribe((n) => (this.wishlistCount = n)));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get displayName(): string {
    if (!this.user) {
      return '';
    }
    return (
      [this.user.first_name, this.user.last_name].filter(Boolean).join(' ') ||
      this.user.name ||
      this.user.email
    );
  }
}
