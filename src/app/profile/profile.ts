import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { PageCrumb, PageShellComponent } from '../layout/page-shell';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { CartService } from '../cart/cart.service';
import { CustomerOrderSummary, OrderTrackingService } from '../orders/order-tracking.service';
import { WishlistService } from '../wishlist/wishlist.service';
import { AddressListComponent } from './address-list';
import { LogoLoaderComponent } from '../ui/logo-loader';
import { CustomerProfileService } from './customer-profile.service';

@Component({
  selector: 'app-profile',
  imports: [RouterLink, AddressListComponent, TranslatePipe, DatePipe, DecimalPipe, NgClass, PageShellComponent, LogoLoaderComponent],
  templateUrl: './profile.html',
})
export class ProfileComponent implements OnInit {
  private readonly auth = inject(CustomerAuthService);
  private readonly profile = inject(CustomerProfileService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  private readonly ordersApi = inject(OrderTrackingService);
  private readonly router = inject(Router);

  readonly crumbs: PageCrumb[] = [{ labelKey: 'NAV.PROFILE' }];
  readonly user = this.auth.currentUser;
  activeTab: 'details' | 'orders' = 'details';
  readonly orders = signal<CustomerOrderSummary[]>([]);
  readonly ordersLoading = signal(false);
  readonly ordersError = signal(false);

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.profile.loadProfile().subscribe({
        next: (account) => this.auth.applyProfile(account.fullName, account.mobileNumber),
      });
      this.loadOrders();
    }
  }

  get userInitials(): string {
    const parts = (this.user()?.fullName ?? '').trim().split(/\s+/).filter(Boolean);
    const first = parts[0]?.charAt(0) ?? '';
    const last = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? '') : '';
    return (first + last).toUpperCase();
  }

  showTab(tab: 'details' | 'orders'): void {
    this.activeTab = tab;
  }

  getStatusClass(status: string): string {
    const s = status.toUpperCase();
    switch (s) {
      case 'PENDING':
        return 'bg-card-yellow text-warning';
      case 'CONFIRMED':
      case 'PROCESSING':
        return 'bg-card-blue text-url';
      case 'SHIPPED':
        return 'bg-card-purple text-secondary';
      case 'DELIVERED':
        return 'bg-card-teal text-success';
      case 'CANCELLED':
      case 'CANCELED':
      case 'RETURNED':
        return 'bg-card-pink text-error';
      default:
        return 'bg-surface-gray text-muted';
    }
  }

  private loadOrders(): void {
    this.ordersLoading.set(true);
    this.ordersError.set(false);
    this.ordersApi.listMine().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.ordersLoading.set(false);
      },
      error: () => {
        this.orders.set([]);
        this.ordersLoading.set(false);
        this.ordersError.set(true);
      },
    });
  }

  logout(): void {
    this.profile.clear();
    this.cart.clear();
    this.wishlist.clear();
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}