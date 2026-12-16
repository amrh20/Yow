import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { LoginComponent } from '../../auth/login/login';
import { CustomerAuthService } from '../../auth/customer-auth.service';
import { CartService } from '../../cart/cart.service';
import { ProductLabelPipe, TokenLabelPipe } from '../../i18n/localize';
import { ToastService } from '../../ui/toast.service';

@Component({
  selector: 'app-cart-page',
  imports: [DecimalPipe, ReactiveFormsModule, RouterLink, TranslatePipe, ProductLabelPipe, TokenLabelPipe, LoginComponent, PageShellComponent],
  templateUrl: './cart.html',
  styleUrl: './cart.scss',
})
export class CartPageComponent implements OnInit {
  private readonly cart = inject(CartService);
  private readonly auth = inject(CustomerAuthService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  readonly crumbs: PageCrumb[] = [{ labelKey: 'NAV.CART' }];
  readonly items = this.cart.items;
  readonly summary = this.cart.summary;
  readonly couponCode = new FormControl('', { nonNullable: true });
  readonly authDialogOpen = signal(false);
  readonly applyingCoupon = signal(false);

  ngOnInit(): void {
    this.cart.refresh().subscribe();
  }

  applyCoupon(): void {
    if (!this.auth.isLoggedIn()) {
      this.authDialogOpen.set(true);
      return;
    }
    const code = this.couponCode.value.trim();
    if (!code || this.applyingCoupon()) {
      return;
    }
    this.applyingCoupon.set(true);
    this.cart.applyCoupon(code).subscribe({
      next: () => {
        this.applyingCoupon.set(false);
        this.couponCode.setValue('');
        this.cart.refresh().subscribe();
        this.toast.showMessage(this.translate.instant('CART.COUPON_APPLIED'));
      },
      error: (error: unknown) => {
        this.applyingCoupon.set(false);
        this.toast.showMessage(this.couponError(error));
      },
    });
  }

  removeCoupon(): void {
    if (this.applyingCoupon()) {
      return;
    }
    this.applyingCoupon.set(true);
    this.cart.removeCoupon().subscribe({
      next: () => {
        this.applyingCoupon.set(false);
        this.cart.refresh().subscribe();
      },
      error: (error: unknown) => {
        this.applyingCoupon.set(false);
        this.toast.showMessage(this.couponError(error));
      },
    });
  }

  closeAuthDialog(): void {
    this.authDialogOpen.set(false);
  }

  private couponError(error: unknown): string {
    const fallback = this.translate.instant('CART.COUPON_INVALID');
    if (!(error instanceof HttpErrorResponse)) {
      return fallback;
    }
    const message = Array.isArray(error.error?.message) ? error.error.message.join(' ') : error.error?.message;
    return typeof message === 'string' && message.trim() ? message : fallback;
  }

  increase(key: string, quantity: number): void {
    this.cart.setQuantity(key, quantity + 1).subscribe();
  }

  decrease(key: string, quantity: number): void {
    this.cart.setQuantity(key, quantity - 1).subscribe();
  }

  remove(key: string): void {
    this.cart.remove(key).subscribe();
  }
}