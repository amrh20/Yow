import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { map } from 'rxjs';

import { AuthDialogService } from '../../auth/auth-dialog.service';
import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { LogoLoaderComponent } from '../../ui/logo-loader';
import { CartService } from '../../cart/cart.service';
import { PackingService } from '../../ui/packing.service';
import { CatalogService, ProductDetail } from '../../catalog/catalog.service';
import { CategoryLabelPipe, ProductLabelPipe, TokenLabelPipe } from '../../i18n/localize';
import { Review, ReviewsService } from '../../reviews/reviews.service';
import { ToastService } from '../../ui/toast.service';
import { WishlistService } from '../../wishlist/wishlist.service';

@Component({
  selector: 'app-product-details',
  imports: [
    DecimalPipe,
    FormsModule,
    RouterLink,
    TranslatePipe,
    ProductLabelPipe,
    CategoryLabelPipe,
    TokenLabelPipe,
    PageShellComponent,
    LogoLoaderComponent,
  ],
  templateUrl: './product-details.html',
  styleUrl: './product-details.scss',
})
export class ProductDetailsComponent {
  private readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);
  private readonly packing = inject(PackingService);
  private readonly reviewsApi = inject(ReviewsService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly wishlist = inject(WishlistService);
  private readonly authDialog = inject(AuthDialogService);
  private readonly route = inject(ActivatedRoute);

  readonly activeIndex = signal(0);
  readonly quantity = signal(1);
  readonly selected = signal<Record<string, string>>({});
  readonly added = signal(false);
  readonly loading = signal(true);
  readonly product = signal<ProductDetail | undefined>(undefined);

  readonly reviews = signal<Review[]>([]);
  readonly reviewsLoading = signal(false);
  readonly reviewsPage = signal(1);
  readonly reviewsTotal = signal(0);
  readonly averageRating = signal(0);
  readonly reviewsCount = signal(0);
  readonly ratingBreakdown = signal<Record<string, number>>({
    '5': 0,
    '4': 0,
    '3': 0,
    '2': 0,
    '1': 0,
  });
  readonly canReview = signal(false);
  readonly eligibleOrderId = signal<string | null>(null);

  readonly formRating = signal(0);
  readonly formHoverRating = signal(0);
  readonly formTitle = signal('');
  readonly formComment = signal('');
  readonly formSubmitting = signal(false);
  readonly loadingMore = signal(false);

  readonly stars = [1, 2, 3, 4, 5] as const;
  readonly breakdownStars = [5, 4, 3, 2, 1] as const;
  readonly detailTab = signal<'description' | 'reviews'>('description');
  readonly openPanel = signal<'benefits' | 'more' | null>(null);
  readonly thumbStart = signal(0);
  private readonly pageSize = 10;
  private readonly visibleThumbCount = 4;

  readonly categorySlug = computed(() => {
    const name = this.product()?.category?.trim().toLowerCase();
    if (!name) {
      return null;
    }
    const match = this.catalog.categories().find(
      (category) =>
        category.name.trim().toLowerCase() === name ||
        category.slug.trim().toLowerCase() === name,
    );
    return match?.slug ?? null;
  });

  readonly crumbs = computed<PageCrumb[]>(() => {
    const item = this.product();
    const items: PageCrumb[] = [{ labelKey: 'NAV.SHOP', link: '/shop' }];
    if (item?.category) {
      items.push({
        label: item.category,
        labelAr: item.categoryAr,
        link: this.categorySlug() ? ['/category', this.categorySlug()] : undefined,
      });
    }
    if (item) {
      items.push({ label: item.name, labelAr: item.nameAr });
    }
    return items;
  });

  readonly favorite = computed(() => {
    const id = this.product()?.id;
    this.wishlist.wishlistIds();
    return !!id && this.wishlist.isFavorite(id);
  });

  readonly visibleThumbs = computed(() => {
    const images = this.product()?.images ?? [];
    return images.slice(this.thumbStart(), this.thumbStart() + this.visibleThumbCount);
  });

  private readonly productId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: this.route.snapshot.paramMap.get('id') },
  );

  readonly selectedCombination = computed(() => {
    const current = this.product();
    if (!current?.combinations.length) {
      return null;
    }
    const picks = this.selected();
    return (
      current.combinations.find((combination) =>
        current.variantGroups.every(
          (group) => combination.skuMapping[group.name] === picks[group.name],
        ),
      ) ?? null
    );
  });

  get isCurrentlyInStock(): boolean {
    const current = this.product();
    if (!current) {
      return false;
    }
    if (current.combinations.length > 0) {
      const combination = this.selectedCombination();
      return combination != null && (combination.stockDistribution?.yow ?? 0) > 0;
    }
    return (current.stockDistribution?.yow ?? 0) > 0;
  }

  readonly canAddToCart = computed(() => {
    const current = this.product();
    if (!current) {
      return false;
    }
    if (current.combinations.length === 0) {
      return true;
    }
    const combination = this.selectedCombination();
    return !!combination?.isAvailable;
  });

  readonly displayPrice = computed(() => {
    const combination = this.selectedCombination();
    const current = this.product();
    if (combination) {
      return combination.finalPrice;
    }
    return current?.price ?? 0;
  });

  readonly compareAtPrice = computed(() => {
    const combination = this.selectedCombination();
    const current = this.product();
    if (combination) {
      return combination.compareAt;
    }
    return current?.compareAt ?? null;
  });

  readonly displayDiscountPercentage = computed(() => {
    const previous = this.compareAtPrice();
    const price = this.displayPrice();
    if (!previous || previous <= price) {
      return null;
    }
    return Math.round((1 - price / previous) * 100);
  });

  readonly hasMoreReviews = computed(() => this.reviews().length < this.reviewsTotal());

  get remainingDealDays(): number | null {
    const product = this.product();
    if (!product?.isHotDealActive || !product.hotDealEndDate) {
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

  readonly activeImage = computed(() => {
    const current = this.product();
    if (!current) {
      return '';
    }
    return current.images[this.activeIndex()] ?? current.images[0];
  });

  constructor() {
    effect(() => {
      const id = this.productId();
      if (!id) {
        this.product.set(undefined);
        this.loading.set(false);
        this.resetReviews();
        return;
      }
      this.loading.set(true);
      this.resetReviews();
      this.catalog.getProduct(id).subscribe({
        next: (detail) => {
          this.product.set(detail);
          this.activeIndex.set(0);
          this.thumbStart.set(0);
          this.detailTab.set('description');
          this.quantity.set(1);
          this.added.set(false);
          this.selected.set(this.defaultSelection(detail));
          this.averageRating.set(detail.averageRating ?? 0);
          this.reviewsCount.set(detail.reviewsCount ?? 0);
          this.loading.set(false);
          this.loadReviews(id, 1, false);
        },
        error: () => {
          this.product.set(undefined);
          this.loading.set(false);
        },
      });
    });
  }

  isColorGroup(name: string): boolean {
    return name.toLowerCase().includes('color');
  }

  toggleFavorite(): void {
    const id = this.product()?.id;
    if (!id) {
      return;
    }
    if (!this.authDialog.ensureLoggedIn(() => this.wishlist.toggleFavorite(id))) {
      return;
    }
    this.wishlist.toggleFavorite(id);
  }

  async shareProduct(): Promise<void> {
    const current = this.product();
    const url = window.location.href;
    if (navigator.share && current) {
      try {
        await navigator.share({ title: current.name, url });
        return;
      } catch {
        return;
      }
    }
    await navigator.clipboard?.writeText(url);
    this.toast.showMessage(this.translate.instant('PRODUCT.LINK_COPIED'));
  }

  showTab(tab: 'description' | 'reviews'): void {
    this.detailTab.set(tab);
  }

  togglePanel(panel: 'benefits' | 'more'): void {
    this.openPanel.update((current) => (current === panel ? null : panel));
  }

  scrollThumbs(direction: -1 | 1): void {
    const images = this.product()?.images ?? [];
    if (images.length <= 1) {
      return;
    }
    const next = (this.activeIndex() + direction + images.length) % images.length;
    this.selectImage(next);
  }

  selectImage(index: number): void {
    const current = this.product();
    if (!current || index < 0 || index >= current.images.length) {
      return;
    }
    this.activeIndex.set(index);
    const maxStart = Math.max(0, current.images.length - this.visibleThumbCount);
    const start = this.thumbStart();
    if (index < start) {
      this.thumbStart.set(index);
    } else if (index >= start + this.visibleThumbCount) {
      this.thumbStart.set(Math.min(maxStart, index - this.visibleThumbCount + 1));
    }
  }

  selectOption(groupName: string, value: string): void {
    this.selected.update((current) => ({ ...current, [groupName]: value }));
    this.added.set(false);
  }

  increase(): void {
    this.quantity.update((value) => value + 1);
  }

  decrease(): void {
    this.quantity.update((value) => Math.max(1, value - 1));
  }

  addToCart(): void {
    const current = this.product();
    if (!current || !this.canAddToCart() || !this.isCurrentlyInStock) {
      return;
    }
    const combination =
      this.selectedCombination() ??
      current.combinations.find((entry) => entry.isAvailable) ??
      current.combinations[0] ??
      null;
    const combinationId = combination?.id ?? null;
    const image = current.images[this.activeIndex()] ?? current.images[0] ?? current.image;
    const source = document.querySelector('.product-hero-image');
    const from = source?.getBoundingClientRect() ?? null;
    this.cart
      .addToCart({
        productId: current.id,
        combinationId,
        quantity: this.quantity(),
        name: current.name,
        image,
        price: this.displayPrice(),
        variant: combination?.label || 'One size',
      })
      .subscribe({
        next: () => {
          this.added.set(true);
          this.packing.pack(image, from);
        },
      });
  }

  scrollToReviews(event: Event): void {
    event.preventDefault();
    this.detailTab.set('reviews');
    document.getElementById('product-info')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  formDisplayRating(): number {
    return this.formHoverRating() || this.formRating();
  }

  setFormHover(value: number): void {
    this.formHoverRating.set(value);
  }

  clearFormHover(): void {
    this.formHoverRating.set(0);
  }

  selectFormRating(value: number): void {
    this.formRating.set(value);
  }

  breakdownPercent(star: number): number {
    const total = this.reviewsCount();
    if (total <= 0) {
      return 0;
    }
    return ((this.ratingBreakdown()[String(star)] ?? 0) / total) * 100;
  }

  customerInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return '?';
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }

  starFilled(rating: number, star: number): boolean {
    return star <= Math.round(rating);
  }

  localizedDescription(item: ProductDetail): string {
    const lang = document.documentElement.lang || 'en';
    if (lang.startsWith('ar')) {
      return item.descriptionAr || item.description || '';
    }
    return item.description || item.descriptionAr || '';
  }

  descriptionDetails(item: ProductDetail): string {
    const { details } = this.parseDescription(this.localizedDescription(item));
    return details;
  }

  descriptionBenefits(item: ProductDetail): string[] {
    return this.parseDescription(this.localizedDescription(item)).benefits;
  }

  descriptionMore(item: ProductDetail): string {
    return this.parseDescription(this.localizedDescription(item)).more;
  }

  reviewHeading(comment: string): string {
    if (!comment) {
      return '';
    }
    const [title] = comment.split(/\n\n+/);
    return comment.includes('\n\n') ? title.trim() : '';
  }

  reviewBody(comment: string): string {
    if (!comment) {
      return '';
    }
    if (!comment.includes('\n\n')) {
      return comment.trim();
    }
    const parts = comment.split(/\n\n+/);
    return parts.slice(1).join('\n\n').trim();
  }

  relativeReviewDate(value: string): string {
    const then = new Date(value).getTime();
    if (!Number.isFinite(then)) {
      return '';
    }
    const days = Math.max(0, Math.floor((Date.now() - then) / (1000 * 60 * 60 * 24)));
    if (days <= 0) {
      return this.translate.instant('REVIEWS.TODAY');
    }
    if (days === 1) {
      return this.translate.instant('REVIEWS.YESTERDAY');
    }
    return this.translate.instant('REVIEWS.DAYS_AGO', { days });
  }

  loadMoreReviews(): void {
    const id = this.product()?.id;
    if (!id || this.loadingMore() || !this.hasMoreReviews()) {
      return;
    }
    this.loadReviews(id, this.reviewsPage() + 1, true);
  }

  submitReview(): void {
    const product = this.product();
    const rating = this.formRating();
    if (!product || rating < 1 || this.formSubmitting() || !this.canReview()) {
      return;
    }

    this.formSubmitting.set(true);
    const title = this.formTitle().trim();
    const body = this.formComment().trim();
    const comment = [title, body].filter(Boolean).join('\n\n');
    const orderId = this.eligibleOrderId();

    this.reviewsApi
      .createReview({
        productId: product.id,
        ...(orderId ? { orderId } : {}),
        rating,
        ...(comment ? { comment } : {}),
      })
      .subscribe({
        next: (review) => {
          this.reviews.update((items) => [review, ...items]);
          this.reviewsTotal.update((total) => total + 1);
          this.canReview.set(false);
          this.eligibleOrderId.set(null);
          this.formRating.set(0);
          this.formTitle.set('');
          this.formComment.set('');
          this.formSubmitting.set(false);
          this.toast.showMessage(this.translate.instant('REVIEWS.SUCCESS'));
          this.refreshStats(product.id);
        },
        error: () => {
          this.toast.showMessage(this.translate.instant('REVIEWS.ERROR'));
          this.formSubmitting.set(false);
        },
      });
  }

  private loadReviews(productId: string, page: number, append: boolean): void {
    if (append) {
      this.loadingMore.set(true);
    } else {
      this.reviewsLoading.set(true);
    }

    this.reviewsApi.getProductReviews(productId, page, this.pageSize).subscribe({
      next: (response) => {
        this.reviews.update((items) => (append ? [...items, ...response.items] : response.items));
        this.reviewsPage.set(response.page);
        this.reviewsTotal.set(response.total);
        this.averageRating.set(response.averageRating);
        this.reviewsCount.set(response.reviewsCount);
        this.ratingBreakdown.set({
          '5': 0,
          '4': 0,
          '3': 0,
          '2': 0,
          '1': 0,
          ...response.ratingBreakdown,
        });
        this.canReview.set(response.canReview === true);
        this.eligibleOrderId.set(response.eligibleOrderId ?? null);
        this.reviewsLoading.set(false);
        this.loadingMore.set(false);

        this.product.update((current) =>
          current
            ? {
                ...current,
                averageRating: response.averageRating,
                reviewsCount: response.reviewsCount,
                commentsCount: response.commentsCount,
              }
            : current,
        );
      },
      error: () => {
        this.reviewsLoading.set(false);
        this.loadingMore.set(false);
      },
    });
  }

  private refreshStats(productId: string): void {
    this.reviewsApi.getProductReviews(productId, 1, this.pageSize).subscribe({
      next: (response) => {
        this.averageRating.set(response.averageRating);
        this.reviewsCount.set(response.reviewsCount);
        this.reviewsTotal.set(response.total);
        this.ratingBreakdown.set({
          '5': 0,
          '4': 0,
          '3': 0,
          '2': 0,
          '1': 0,
          ...response.ratingBreakdown,
        });
        this.canReview.set(response.canReview === true);
        this.eligibleOrderId.set(response.eligibleOrderId ?? null);
        this.product.update((current) =>
          current
            ? {
                ...current,
                averageRating: response.averageRating,
                reviewsCount: response.reviewsCount,
                commentsCount: response.commentsCount,
              }
            : current,
        );
      },
    });
  }

  private resetReviews(): void {
    this.reviews.set([]);
    this.reviewsPage.set(1);
    this.reviewsTotal.set(0);
    this.averageRating.set(0);
    this.reviewsCount.set(0);
    this.ratingBreakdown.set({ '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 });
    this.canReview.set(false);
    this.eligibleOrderId.set(null);
    this.formRating.set(0);
    this.formHoverRating.set(0);
    this.formTitle.set('');
    this.formComment.set('');
    this.formSubmitting.set(false);
    this.reviewsLoading.set(false);
    this.loadingMore.set(false);
  }

  private parseDescription(text: string): { details: string; benefits: string[]; more: string } {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const benefits: string[] = [];
    const paragraphs: string[] = [];
    for (const line of lines) {
      const bullet = line.match(/^[-•*]\s+(.*)$/);
      if (bullet?.[1]) {
        benefits.push(bullet[1]);
      } else {
        paragraphs.push(line);
      }
    }
    return {
      details: paragraphs[0] ?? '',
      benefits,
      more: paragraphs.slice(1).join('\n\n'),
    };
  }

  private defaultSelection(product: ProductDetail): Record<string, string> {
    const first =
      product.combinations.find((entry) => entry.isAvailable) ??
      product.combinations[0];
    if (first) {
      return { ...first.skuMapping };
    }
    return Object.fromEntries(
      product.variantGroups.map((group) => [group.name, group.options[0]?.label ?? '']),
    );
  }
}
