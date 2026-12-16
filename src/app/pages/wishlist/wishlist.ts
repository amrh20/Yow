import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { LogoLoaderComponent } from '../../ui/logo-loader';
import { LoginComponent } from '../../auth/login/login';
import { CustomerAuthService } from '../../auth/customer-auth.service';
import { ProductCardComponent } from '../../catalog/product-card';
import { WishlistService } from '../../wishlist/wishlist.service';

@Component({
  selector: 'app-wishlist-page',
  imports: [RouterLink, TranslatePipe, ProductCardComponent, LoginComponent, PageShellComponent, LogoLoaderComponent],
  templateUrl: './wishlist.html',
})
export class WishlistPageComponent implements OnInit {
  private readonly auth = inject(CustomerAuthService);
  private readonly wishlist = inject(WishlistService);

  readonly crumbs: PageCrumb[] = [{ labelKey: 'NAV.WISHLIST' }];
  readonly products = this.wishlist.products;
  readonly loading = signal(false);
  readonly authDialogOpen = signal(false);

  get isLoggedIn(): boolean {
    return this.auth.isLoggedIn();
  }

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    if (!this.auth.isLoggedIn()) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.wishlist.loadWishlist().subscribe({
      next: () => this.loading.set(false),
      error: () => this.loading.set(false),
    });
  }

  openAuthDialog(): void {
    this.authDialogOpen.set(true);
  }

  closeAuthDialog(): void {
    this.authDialogOpen.set(false);
  }

  onAuthenticated(): void {
    this.closeAuthDialog();
    this.refresh();
  }
}
