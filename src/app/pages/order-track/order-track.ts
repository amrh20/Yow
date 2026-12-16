import { DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { CustomerAuthService } from '../../auth/customer-auth.service';
import { ActiveOrder, OrderTrackingService, RECENT_ORDER_KEY } from '../../orders/order-tracking.service';

@Component({
  selector: 'app-order-track',
  imports: [DecimalPipe, ReactiveFormsModule, TranslatePipe, RouterLink, PageShellComponent],
  templateUrl: './order-track.html',
})
export class OrderTrackComponent implements OnInit {
  private readonly tracking = inject(OrderTrackingService);
  private readonly auth = inject(CustomerAuthService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);

  readonly crumbs: PageCrumb[] = [{ labelKey: 'TRACK.TITLE' }];
  readonly loading = signal(false);
  readonly notFound = signal(false);
  readonly activeOrder = signal<ActiveOrder | null>(null);

  readonly form = this.fb.nonNullable.group({
    orderId: ['', Validators.required],
    phone: ['', Validators.required],
  });

  ngOnInit(): void {
    const recent = localStorage.getItem(RECENT_ORDER_KEY);
    if (recent) {
      this.form.controls.orderId.setValue(recent);
    }
    if (!this.auth.isLoggedIn()) {
      return;
    }
    const phone = this.auth.currentUser()?.mobileNumber ?? '';
    if (phone) {
      this.form.controls.phone.setValue(phone);
    }
    this.tracking.getActive().subscribe((order) => this.activeOrder.set(order));
  }

  orderRef(order: ActiveOrder): string {
    const id = order._id || order.id || order.orderNumber || '';
    return id === 'undefined' ? '' : id;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { orderId, phone } = this.form.getRawValue();
    this.loading.set(true);
    this.notFound.set(false);
    this.tracking.track(orderId.trim(), phone.trim()).subscribe({
      next: (response) => {
        this.loading.set(false);
        const id = response.id || orderId.trim();
        void this.router.navigate(['/track', id], {
          queryParams: { phone: phone.trim() },
          state: { order: response },
        });
      },
      error: () => {
        this.loading.set(false);
        this.notFound.set(true);
      },
    });
  }
}