import { DecimalPipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { LoginComponent } from '../auth/login/login';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { ProductLabelPipe } from '../i18n/localize';
import { WishlistService } from '../wishlist/wishlist.service';
import { Product, VariantGroup } from './catalog.service';

@Component({
  selector: 'app-product-card',
  imports: [DecimalPipe, RouterLink, TranslatePipe, ProductLabelPipe, LoginComponent],
  templateUrl: './product-card.html',
})
export class ProductCardComponent {
  private readonly translate = inject(TranslateService);
  private readonly auth = inject(CustomerAuthService);
  private readonly wishlist = inject(WishlistService);

  readonly product = input.required<Product>();
  readonly authDialogOpen = signal(false);
  private pendingFavoriteId: string | null = null;

  isFavorite(): boolean {
    return this.wishlist.isFavorite(this.product().id);
  }

  onToggleFavorite(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    const productId = this.product().id;
    if (!this.auth.isLoggedIn()) {
      this.pendingFavoriteId = productId;
      this.authDialogOpen.set(true);
      return;
    }
    this.wishlist.toggleFavorite(productId);
  }

  closeAuthDialog(): void {
    this.authDialogOpen.set(false);
    this.pendingFavoriteId = null;
  }

  onAuthenticated(): void {
    const productId = this.pendingFavoriteId ?? this.product().id;
    this.authDialogOpen.set(false);
    this.pendingFavoriteId = null;
    this.wishlist.toggleFavorite(productId);
  }

  get variantBadgeLabel(): string {
    const nonColorGroups = (this.product().variantGroups ?? []).filter((group) => {
      const name = group.name.toLowerCase();
      return !name.includes('color') && !name.includes('لون');
    });
    if (nonColorGroups.length === 1 && !this.colorVariantGroup) {
      const name = nonColorGroups[0].name.trim();
      const label = name.toLowerCase().endsWith('s') ? name : `${name}s`;
      return `${this.totalVariantCount} ${label}`;
    }
    return this.translate.instant('PRODUCT.STYLES', { count: this.totalVariantCount });
  }

  get colorVariantGroup(): VariantGroup | undefined {
    return this.product().variantGroups?.find((group) => {
      const name = group.name.toLowerCase();
      const isColor = name.includes('color') || name.includes('لون');
      return isColor && group.options.some((option) => !!option.hexCode);
    });
  }

  get displayColors(): string[] {
    return (this.colorVariantGroup?.options ?? [])
      .map((option) => option.hexCode)
      .filter((hex): hex is string => !!hex)
      .slice(0, 3);
  }

  get totalVariantCount(): number {
    if (this.colorVariantGroup) {
      return this.colorVariantGroup.options.length;
    }
    return this.product().combinations?.length ?? 0;
  }

  get remainingDealDays(): number | null {
    const product = this.product();
    if (!product.isHotDealActive || !product.hotDealEndDate) {
      return null;
    }
    const end = new Date(product.hotDealEndDate);
    const now = new Date();
    const msPerDay = 1000 * 60 * 60 * 24;
    const diff = Math.ceil((end.getTime() - now.getTime()) / msPerDay);
    if (diff < 1) {
      return 1;
    }
    return diff;
  }
}
