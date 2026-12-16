import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { CustomerAuthService } from '../../auth/customer-auth.service';
import { Banner, BannerSlide, GroupedBanners } from '../../banners/banner.model';
import { BannersService } from '../../banners/banners.service';
import { CatalogService, Category, Product } from '../../catalog/catalog.service';
import { ProductCardComponent } from '../../catalog/product-card';
import { CategoryLabelPipe } from '../../i18n/localize';
import { ActiveOrder, OrderTrackingService } from '../../orders/order-tracking.service';
import { LogoLoaderComponent } from '../../ui/logo-loader';

const HERO_AUTOPLAY_MS = 5000;
const CATEGORY_PASTELS = [
  'bg-card-yellow',
  'bg-card-purple',
  'bg-card-teal',
  'bg-card-orange',
  'bg-card-pink',
  'bg-card-blue',
] as const;

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    TranslatePipe,
    CategoryLabelPipe,
    ProductCardComponent,
    DecimalPipe,
    FormsModule,
    LogoLoaderComponent,
  ],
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
  readonly recentProducts = signal<Product[]>([]);
  readonly activeOrder = signal<ActiveOrder | null>(null);
  readonly authPhone = signal(this.auth.currentUser()?.mobileNumber ?? '');
  readonly banners = signal<GroupedBanners>({
    HERO: [],
    PROMO_TOP: [],
    MID_BANNER: [],
    BOTTOM_BANNER: [],
  });
  readonly heroIndex = signal(0);
  readonly newsletterEmail = signal('');
  readonly bannersLoading = signal(true);
  readonly categoryPastels = CATEGORY_PASTELS;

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
  readonly heroSlots = computed(() => {
    const slides = this.heroSlides();
    return {
      topLeft: slides[0] ?? null,
      topRight: slides[1] ?? null,
      bottom: slides[2] ?? null,
      feature: slides[3] ?? slides[0] ?? null,
    };
  });
  private readonly lang = signal(this.translate.getCurrentLang());
  private heroAutoplayTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.stopHeroAutoplay());

    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      this.lang.set(event.lang);
    });

    this.catalog.listProducts({ promotionsOnly: true, limit: 4 }).subscribe({
      next: (items) => this.promotionalProducts.set(items),
      error: () => this.promotionalProducts.set([]),
    });

    this.catalog.listProducts({ limit: 5 }).subscribe({
      next: (items) => this.recentProducts.set(items.slice(0, 5)),
      error: () => this.recentProducts.set([]),
    });

    if (this.auth.isLoggedIn()) {
      this.tracking.getActive().subscribe((order) => this.activeOrder.set(order));
    }

    this.bannersApi.getBanners().subscribe({
      next: (grouped) => {
        this.banners.set(grouped);
        this.heroIndex.set(0);
        this.bannersLoading.set(false);
        this.startHeroAutoplay();
      },
      error: () => {
        this.banners.set({
          HERO: [],
          PROMO_TOP: [],
          MID_BANNER: [],
          BOTTOM_BANNER: [],
        });
        this.bannersLoading.set(false);
        this.stopHeroAutoplay();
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

  categoryTone(category: Category, index: number): string {
    if (category.backgroundImage) {
      return 'bg-cover bg-center bg-no-repeat';
    }
    return CATEGORY_PASTELS[index % CATEGORY_PASTELS.length];
  }

  categoryBackgroundImage(category: Category): string | null {
    return category.backgroundImage
      ? `url(${category.backgroundImage})`
      : null;
  }

  orderRef(order: ActiveOrder): string {
    const id = order._id || order.id || order.orderId || order.orderNumber || '';
    return id === 'undefined' ? '' : id;
  }

  onNewsletterSubmit(): void {
    this.newsletterEmail.set('');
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

  private stopHeroAutoplay(): void {
    if (this.heroAutoplayTimer) {
      clearInterval(this.heroAutoplayTimer);
      this.heroAutoplayTimer = null;
    }
  }
}
