import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription } from 'rxjs';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { LogoLoaderComponent } from '../../ui/logo-loader';
import { CustomerAuthService } from '../../auth/customer-auth.service';
import { AssetUrlPipe } from '../../core/assets/asset-url.pipe';
import { RealtimeService } from '../../core/realtime/realtime.service';
import { ProductLabelPipe } from '../../i18n/localize';
import {
  OrderTrackingService,
  TrackOrderItem,
  TrackOrderResponse,
} from '../../orders/order-tracking.service';
import { ReviewModalComponent } from '../../reviews/review-modal';

const TIMELINE_STEPS = ['PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED'] as const;

type TimelineStep = (typeof TIMELINE_STEPS)[number];
type OrderPhase = TimelineStep | 'CANCELLED';

@Component({
  selector: 'app-order-details',
  imports: [
    DatePipe,
    DecimalPipe,
    NgClass,
    RouterLink,
    TranslatePipe,
    ProductLabelPipe,
    LogoLoaderComponent,
    AssetUrlPipe,
    PageShellComponent,
    ReviewModalComponent,
  ],
  templateUrl: './order-details.html',
})
export class OrderDetailsComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly tracking = inject(OrderTrackingService);
  private readonly auth = inject(CustomerAuthService);
  private readonly realtime = inject(RealtimeService);
  private statusSubscription: Subscription | null = null;

  readonly crumbs: PageCrumb[] = [{ labelKey: 'TRACK.TITLE', link: '/track' }, { labelKey: 'TRACK.DETAILS' }];
  readonly steps = TIMELINE_STEPS;
  readonly loading = signal(true);
  readonly missing = signal(false);
  readonly order = signal<TrackOrderResponse | null>(null);
  readonly reviewTarget = signal<TrackOrderItem | null>(null);

  get backLink(): string {
    return this.auth.isLoggedIn() ? '/profile' : '/track';
  }

  get backQueryParams(): Record<string, string> | null {
    return this.auth.isLoggedIn() ? { tab: 'orders' } : null;
  }

  get backLabelKey(): string {
    return this.auth.isLoggedIn() ? 'TRACK.BACK_TO_ORDERS' : 'TRACK.BACK';
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    if (!id || id === 'undefined') {
      this.loading.set(false);
      this.missing.set(true);
      return;
    }
    const fromState = history.state?.order as TrackOrderResponse | undefined;
    if (fromState && (fromState.id === id || fromState.orderNumber === id)) {
      this.order.set(fromState);
      this.loading.set(false);
    } else {
      this.load(id);
    }
    this.statusSubscription = this.realtime.onOrderStatusUpdated().subscribe((event) => {
      const current = this.order();
      if (!current) {
        return;
      }
      if (current.id !== event.orderId && current.orderNumber !== event.orderNumber) {
        return;
      }
      this.order.set({ ...current, status: event.status });
    });
  }

  ngOnDestroy(): void {
    this.statusSubscription?.unsubscribe();
  }

  phase(): OrderPhase {
    return canonicalStatus(this.order()?.status ?? '');
  }

  reached(step: TimelineStep): boolean {
    const phase = this.phase();
    if (phase === 'CANCELLED') {
      return false;
    }
    return TIMELINE_STEPS.indexOf(step) <= TIMELINE_STEPS.indexOf(phase);
  }

  orderIdForReview(): string {
    const current = this.order();
    return current?._id || current?.id || '';
  }

  canRateItems(): boolean {
    return this.auth.isLoggedIn() && this.phase() === 'DELIVERED';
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

  openReview(item: TrackOrderItem): void {
    if (!this.canRateItems()) {
      return;
    }
    this.reviewTarget.set(item);
  }

  closeReview(): void {
    this.reviewTarget.set(null);
  }

  onReviewSubmitted(payload: { rating: number; comment: string }): void {
    const target = this.reviewTarget();
    const current = this.order();
    if (!target || !current) {
      return;
    }
    this.order.set({
      ...current,
      items: current.items.map((item) =>
        item.productId === target.productId
          ? {
              ...item,
              isReviewed: true,
              review: { rating: payload.rating, comment: payload.comment },
            }
          : item,
      ),
    });
    this.reviewTarget.set(null);
  }

  private load(id: string): void {
    if (!id) {
      this.loading.set(false);
      this.missing.set(true);
      return;
    }

    const onSuccess = (response: TrackOrderResponse) => {
      this.order.set(response);
      this.loading.set(false);
    };
    const onError = () => {
      this.loading.set(false);
      this.missing.set(true);
    };

    if (this.auth.isLoggedIn()) {
      this.tracking.trackMine(id).subscribe({
        next: onSuccess,
        error: () => {
          const phone =
            this.route.snapshot.queryParamMap.get('phone') ||
            this.auth.currentUser()?.mobileNumber ||
            '';
          if (!phone) {
            onError();
            return;
          }
          this.tracking.track(id, phone).subscribe({ next: onSuccess, error: onError });
        },
      });
      return;
    }

    const phone = this.route.snapshot.queryParamMap.get('phone') || '';
    if (!phone) {
      onError();
      return;
    }
    this.tracking.track(id, phone).subscribe({ next: onSuccess, error: onError });
  }
}

function canonicalStatus(status: string): OrderPhase {
  const value = status.trim().toLowerCase();
  if (value.includes('cancel')) {
    return 'CANCELLED';
  }
  if (value.includes('deliver')) {
    return 'DELIVERED';
  }
  if (value.includes('ship')) {
    return 'SHIPPED';
  }
  if (value.includes('confirm') || value.includes('process')) {
    return 'CONFIRMED';
  }
  return 'PENDING';
}
