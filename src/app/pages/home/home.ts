import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { CustomerAuthService } from '../../auth/customer-auth.service';
import { Banner, BannerSlide, GroupedBanners } from '../../banners/banner.model';
import { BannersService } from '../../banners/banners.service';
import { CatalogService, Product } from '../../catalog/catalog.service';
import { ProductCardComponent } from '../../catalog/product-card';
import { CategoryLabelPipe } from '../../i18n/localize';
import { ActiveOrder, OrderTrackingService } from '../../orders/order-tracking.service';

const HERO_AUTOPLAY_MS = 5000;
const MID_AUTOPLAY_MS = 4000;

@Component({
  selector: 'app-home',
  imports: [RouterLink, TranslatePipe, CategoryLabelPipe, ProductCardComponent, DecimalPipe],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomeComponent {
  private readonly catalog = inject(CatalogService);
  private readonly auth = inject(CustomerAuthService);
  private readonly tracking = inject(OrderTrackingService);
  private readonly bannersApi = inject(BannersService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = this.catalog.categories;
  readonly promotionalProducts = signal<Product[]>([]);
  readonly activeOrder = signal<ActiveOrder | null>(null);
  readonly authPhone = signal(this.auth.currentUser()?.mobileNumber ?? '');
  readonly banners = signal<GroupedBanners>({
    HERO: [],
    PROMO_TOP: [],
    MID_BANNER: [],
    BOTTOM_BANNER: [],
  });
  readonly heroIndex = signal(0);
  /** Active image index per mid-banner id (for multi-image fade sliders). */
  readonly midImageIndex = signal<Record<string, number>>({});

  readonly heroSlides = computed((): BannerSlide[] =>
    this.banners().HERO.flatMap((banner) =>
      banner.images.map((imageUrl, imageIndex) => ({
        key: `${banner.id}-${imageIndex}`,
        imageUrl,
        banner,
      })),
    ),
  );
  readonly midBanners = computed(() => this.banners().MID_BANNER);
  private readonly lang = signal(this.translate.getCurrentLang());

  private heroAutoplayTimer: ReturnType<typeof setInterval> | null = null;
  private midAutoplayTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopHeroAutoplay();
      this.stopMidAutoplay();
    });

    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      this.lang.set(event.lang);
    });

    this.catalog.listProducts({ promotionsOnly: true, limit: 8 }).subscribe({
      next: (items) => this.promotionalProducts.set(items),
      error: () => this.promotionalProducts.set([]),
    });

    if (this.auth.isLoggedIn()) {
      this.tracking.getActive().subscribe((order) => this.activeOrder.set(order));
    }

    this.bannersApi.getBanners().subscribe({
      next: (grouped) => {
        this.banners.set(grouped);
        this.heroIndex.set(0);
        this.midImageIndex.set({});
        this.startHeroAutoplay();
        this.startMidAutoplay();
      },
      error: () => {
        this.banners.set({
          HERO: [],
          PROMO_TOP: [],
          MID_BANNER: [],
          BOTTOM_BANNER: [],
        });
        this.stopHeroAutoplay();
        this.stopMidAutoplay();
      },
    });
  }

  bannerTitle(banner: Banner): string {
    return this.lang() === 'ar' ? banner.titleAr || banner.titleEn : banner.titleEn || banner.titleAr;
  }

  bannerDescription(banner: Banner): string {
    return this.lang() === 'ar'
      ? banner.descriptionAr || banner.descriptionEn
      : banner.descriptionEn || banner.descriptionAr;
  }

  isBannerClickable(banner: Banner): boolean {
    return banner.targetType !== 'NONE';
  }

  onBannerClick(banner: Banner): void {
    this.bannersApi.handleBannerClick(banner);
  }

  midActiveIndex(banner: Banner): number {
    const total = banner.images.length;
    if (total <= 0) {
      return 0;
    }
    return (this.midImageIndex()[banner.id] ?? 0) % total;
  }

  prevHero(): void {
    const total = this.heroSlides().length;
    if (total <= 1) {
      return;
    }
    this.heroIndex.update((index) => (index - 1 + total) % total);
    this.restartHeroAutoplay();
  }

  nextHero(): void {
    const total = this.heroSlides().length;
    if (total <= 1) {
      return;
    }
    this.heroIndex.update((index) => (index + 1) % total);
    this.restartHeroAutoplay();
  }

  goToHero(index: number): void {
    const total = this.heroSlides().length;
    if (index < 0 || index >= total) {
      return;
    }
    this.heroIndex.set(index);
    this.restartHeroAutoplay();
  }

  orderRef(order: ActiveOrder): string {
    const id = order._id || order.id || order.orderId || order.orderNumber || '';
    return id === 'undefined' ? '' : id;
  }

  private startHeroAutoplay(): void {
    this.stopHeroAutoplay();
    if (this.heroSlides().length <= 1) {
      return;
    }
    this.heroAutoplayTimer = setInterval(() => {
      const total = this.heroSlides().length;
      if (total <= 1) {
        return;
      }
      this.heroIndex.update((index) => (index + 1) % total);
    }, HERO_AUTOPLAY_MS);
  }

  private restartHeroAutoplay(): void {
    this.startHeroAutoplay();
  }

  private stopHeroAutoplay(): void {
    if (this.heroAutoplayTimer) {
      clearInterval(this.heroAutoplayTimer);
      this.heroAutoplayTimer = null;
    }
  }

  private startMidAutoplay(): void {
    this.stopMidAutoplay();
    const multiImage = this.midBanners().some((banner) => banner.images.length > 1);
    if (!multiImage) {
      return;
    }
    this.midAutoplayTimer = setInterval(() => {
      this.midImageIndex.update((current) => {
        const next = { ...current };
        for (const banner of this.midBanners()) {
          const total = banner.images.length;
          if (total <= 1) {
            continue;
          }
          next[banner.id] = ((next[banner.id] ?? 0) + 1) % total;
        }
        return next;
      });
    }, MID_AUTOPLAY_MS);
  }

  private stopMidAutoplay(): void {
    if (this.midAutoplayTimer) {
      clearInterval(this.midAutoplayTimer);
      this.midAutoplayTimer = null;
    }
  }
}
