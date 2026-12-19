import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { PageCrumb, PageShellComponent } from '../layout/page-shell';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { CartService } from '../cart/cart.service';
import { CustomerOrderSummary, OrderTrackingService } from '../orders/order-tracking.service';
import { WishlistService } from '../wishlist/wishlist.service';
import { AddressListComponent } from './address-list';
import { LogoLoaderComponent } from '../ui/logo-loader';
import { PaginationComponent } from '../shared/pagination';
import { DeliveryAddressService } from '../location/delivery-address.service';
import { CustomerProfileService } from './customer-profile.service';

const ORDERS_PAGE_SIZE = 5;

@Component({
  selector: 'app-profile',
  imports: [
    RouterLink,
    AddressListComponent,
    TranslatePipe,
    DatePipe,
    DecimalPipe,
    NgClass,
    PageShellComponent,
    LogoLoaderComponent,
    PaginationComponent,
  ],
  templateUrl: './profile.html',
})
export class ProfileComponent implements OnInit {
  private readonly auth = inject(CustomerAuthService);
  private readonly profile = inject(CustomerProfileService);
  private readonly delivery = inject(DeliveryAddressService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  private readonly ordersApi = inject(OrderTrackingService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly crumbs: PageCrumb[] = [{ labelKey: 'NAV.PROFILE' }];
  readonly user = this.auth.currentUser;
  activeTab: 'details' | 'orders' = 'details';
  readonly orders = signal<CustomerOrderSummary[]>([]);
  readonly ordersLoading = signal(false);
  readonly ordersError = signal(false);
  readonly ordersPage = signal(1);
  readonly ordersPageSize = ORDERS_PAGE_SIZE;

  readonly ordersTotalPages = computed(() =>
    Math.max(1, Math.ceil(this.orders().length / this.ordersPageSize)),
  );

  readonly pagedOrders = computed(() => {
    const start = (this.ordersPage() - 1) * this.ordersPageSize;
    return this.orders().slice(start, start + this.ordersPageSize);
  });

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('tab') === 'orders') {
      this.activeTab = 'orders';
    }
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
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: tab === 'orders' ? { tab: 'orders' } : {},
      replaceUrl: true,
    });
  }

  setOrdersPage(page: number): void {
    const next = Math.min(Math.max(1, page), this.ordersTotalPages());
    this.ordersPage.set(next);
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
        this.ordersPage.set(1);
        this.ordersLoading.set(false);
      },
      error: () => {
        this.orders.set([]);
        this.ordersPage.set(1);
        this.ordersLoading.set(false);
        this.ordersError.set(true);
      },
    });
  }

  logout(): void {
    this.profile.clear();
    this.delivery.clear();
    this.cart.clear();
    this.wishlist.clear();
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}