import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { CustomerProfileService } from '../../profile/customer-profile.service';
import { WishlistService } from '../../wishlist/wishlist.service';
import { CustomerAuthService } from '../customer-auth.service';

@Component({
  selector: 'app-login',
  imports: [NgTemplateOutlet, ReactiveFormsModule, RouterLink, TranslatePipe, PageShellComponent],
  templateUrl: './login.html',
})
export class LoginComponent {
  private readonly auth = inject(CustomerAuthService);
  private readonly profile = inject(CustomerProfileService);
  private readonly wishlist = inject(WishlistService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly crumbs: PageCrumb[] = [{ labelKey: 'AUTH.SIGN_IN' }];
  /** When true, stay in place and emit `authenticated` instead of navigating. */
  readonly embed = input(false);
  readonly authenticated = output<void>();

  readonly error = signal('');
  readonly loading = signal(false);

  readonly form = this.fb.nonNullable.group({
    mobile: ['', [Validators.required, Validators.pattern(/^[0-9+\s-]{8,}$/)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { mobile, password } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.auth.login(mobile, password).subscribe({
      next: () => {
        this.wishlist.loadWishlist().subscribe();
        this.profile.loadProfile().subscribe({
          next: (account) => {
            this.auth.applyProfile(account.fullName, account.mobileNumber);
            this.finishSuccess();
          },
          error: () => this.finishSuccess(),
        });
      },
      error: () => {
        this.loading.set(false);
        this.error.set('AUTH.BAD_CREDENTIALS');
      },
    });
  }

  private finishSuccess(): void {
    this.loading.set(false);
    if (this.embed()) {
      this.authenticated.emit();
      return;
    }
    void this.router.navigateByUrl('/profile');
  }
}
