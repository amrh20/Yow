import { DecimalPipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { LoginComponent } from '../auth/login/login';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { CartService } from '../cart/cart.service';
import { PackingService } from '../ui/packing.service';
import { CategoryLabelPipe, ProductLabelPipe } from '../i18n/localize';
import { WishlistService } from '../wishlist/wishlist.service';
import { Product, VariantGroup } from './catalog.service';

export type ProductCardVariant = 'card' | 'small' | 'list';

@Component({
  selector: 'app-product-card',
  imports: [DecimalPipe, RouterLink, TranslatePipe, ProductLabelPipe, CategoryLabelPipe, LoginComponent],
  templateUrl: './product-card.html',
})
export class ProductCardComponent {
  private readonly translate = inject(TranslateService);
  private readonly auth = inject(CustomerAuthService);
  private readonly wishlist = inject(WishlistService);
  private readonly cart = inject(CartService);
  private readonly packing = inject(PackingService);

  readonly product = input.required<Product>();
  readonly variant = input<ProductCardVariant>('card');
  readonly bordered = input(false);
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

  /** True when the shopper should open the PDP to pick options. */
  get hasSelectableVariants(): boolean {
    const product = this.product();
    if (product.hasVariants === true) {
      return true;
    }
    const groups = product.variantGroups ?? [];
    if (groups.some((group) => group.options.length > 1) || groups.length > 1) {
      return true;
    }
    return (product.combinations?.length ?? 0) > 1;
  }

  onAddToCart(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    const product = this.product();
    const image = (event.currentTarget as HTMLElement).closest('article')?.querySelector('img');
    const from = image?.getBoundingClientRect() ?? null;
    this.cart
      .addToCart({
        productId: product.id,
        combinationId: product.defaultCombinationId ?? null,
        name: product.name,
        image: product.image,
        price: product.finalPrice,
        quantity: 1,
        variant: '',
      })
      .subscribe(() => this.packing.pack(product.image, from));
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

  readonly starSlots = [1, 2, 3, 4, 5] as const;

  /** 0–100 fill for a given star index (supports halves like 3.5). */
  starFillPercent(star: number): number {
    const rating = this.product().averageRating ?? 0;
    const fill = rating - (star - 1);
    if (fill >= 1) {
      return 100;
    }
    if (fill <= 0) {
      return 0;
    }
    return Math.round(fill * 100);
  }

  get reviewsLabelCount(): number {
    return this.product().commentsCount || this.product().reviewsCount || 0;
  }
}
