import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { CustomerProfileService } from '../../profile/customer-profile.service';
import { WishlistService } from '../../wishlist/wishlist.service';
import { CustomerAuthService } from '../customer-auth.service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, PageShellComponent],
  templateUrl: './register.html',
})
export class RegisterComponent {
  readonly crumbs: PageCrumb[] = [{ labelKey: 'AUTH.CREATE' }];
  private readonly auth = inject(CustomerAuthService);
  private readonly profile = inject(CustomerProfileService);
  private readonly wishlist = inject(WishlistService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly error = signal('');
  readonly loading = signal(false);

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    mobile: ['', [Validators.required, Validators.pattern(/^[0-9+\s-]{8,}$/)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { fullName, mobile, password } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.auth
      .register({ fullName, mobileNumber: mobile, password })
      .subscribe({
        next: () => {
          this.wishlist.loadWishlist().subscribe();
          this.profile.loadProfile().subscribe({
            next: (account) => {
              this.auth.applyProfile(account.fullName, account.mobileNumber);
              this.loading.set(false);
              void this.router.navigateByUrl('/profile');
            },
            error: () => {
              this.loading.set(false);
              void this.router.navigateByUrl('/profile');
            },
          });
        },
        error: () => {
          this.loading.set(false);
          this.error.set('AUTH.REGISTER_FAILED');
        },
      });
  }
}