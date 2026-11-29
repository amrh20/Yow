import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { CustomerAuthService } from '../auth/customer-auth.service';
import { CartService } from '../cart/cart.service';
import { CustomerOrderSummary, OrderTrackingService } from '../orders/order-tracking.service';
import { WishlistService } from '../wishlist/wishlist.service';
import { AddressListComponent } from './address-list';
import { CustomerProfileService } from './customer-profile.service';

@Component({
  selector: 'app-profile',
  imports: [RouterLink, AddressListComponent, TranslatePipe, DatePipe, DecimalPipe, NgClass],
  templateUrl: './profile.html',
})
export class ProfileComponent implements OnInit {
  private readonly auth = inject(CustomerAuthService);
  private readonly profile = inject(CustomerProfileService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  private readonly ordersApi = inject(OrderTrackingService);
  private readonly router = inject(Router);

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
        return 'bg-yellow-100 text-yellow-800';
      case 'CONFIRMED':
      case 'PROCESSING':
        return 'bg-blue-100 text-blue-800';
      case 'SHIPPED':
        return 'bg-purple-100 text-purple-800';
      case 'DELIVERED':
        return 'bg-green-100 text-green-800';
      case 'CANCELLED':
      case 'CANCELED':
      case 'RETURNED':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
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