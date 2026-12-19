import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, HostListener, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { combineLatest, map } from 'rxjs';

import { CatalogService, Category, Product, ProductSort } from '../../catalog/catalog.service';
import { ProductCardComponent, ProductCardVariant } from '../../catalog/product-card';
import { CategoryLabelPipe } from '../../i18n/localize';
import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { PaginationComponent } from '../../shared/pagination';
import { LogoLoaderComponent } from '../../ui/logo-loader';

type SortKey = 'featured' | 'price-asc' | 'price-desc';

type ActiveFilterKind = 'category' | 'sale' | 'rating' | 'price';

export interface ActiveFilterChip {
  id: string;
  kind: ActiveFilterKind;
  labelKey?: string;
  labelParams?: Record<string, string | number>;
  category?: Category;
}

const PAGE_SIZE = 9;

const RATING_OPTIONS = [
  { min: 4.5, filled: 4, half: true },
  { min: 4, filled: 4, half: false },
  { min: 3, filled: 3, half: false },
  { min: 2, filled: 2, half: false },
  { min: 1, filled: 1, half: false },
] as const;

@Component({
  selector: 'app-category-view',
  imports: [
    DecimalPipe,
    RouterLink,
    ProductCardComponent,
    TranslatePipe,
    CategoryLabelPipe,
    PageShellComponent,
    PaginationComponent,
    LogoLoaderComponent,
  ],
  templateUrl: './category-view.html',
  styleUrl: './category-view.scss',
})
export class CategoryViewComponent {
  private readonly catalog = inject(CatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly categories = this.catalog.categories;
  readonly sort = signal<SortKey>('featured');
  readonly saleOnly = signal(false);
  readonly minRating = signal<number | null>(null);
  readonly priceFrom = signal<number | null>(null);
  readonly priceTo = signal<number | null>(null);
  private readonly committedMinPrice = signal<number | null>(null);
  private readonly committedMaxPrice = signal<number | null>(null);
  readonly filtersOpen = signal(false);
  readonly viewMode = signal<ProductCardVariant>('card');
  readonly products = signal<Product[]>([]);
  readonly page = signal(1);
  readonly pageSize = PAGE_SIZE;
  readonly loading = signal(false);
  readonly searchText = signal('');
  readonly showMoreCategories = signal(false);
  readonly sectionOpen = signal({ category: true, offers: true, rating: true, price: true });
  readonly ratingOptions = RATING_OPTIONS;
  readonly facets = this.catalog.productFacets;

  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('slug'))),
    { initialValue: this.route.snapshot.paramMap.get('slug') },
  );

  readonly category = computed(() => {
    const slug = this.slug();
    return slug ? this.catalog.categoryBySlug(slug) : undefined;
  });

  readonly missing = computed(() => {
    const slug = this.slug();
    const loaded = this.categories().length > 0;
    return !!slug && loaded && !this.catalog.categoryBySlug(slug);
  });

  readonly crumbs = computed<PageCrumb[]>(() => {
    const current = this.category();
    const items: PageCrumb[] = [{ labelKey: 'NAV.SHOP', link: current ? '/shop' : undefined }];
    if (current) {
      items.push({ label: current.name, labelAr: current.nameAr });
    }
    return items;
  });

  readonly visibleCategories = computed(() => {
    const items = this.categories();
    return this.showMoreCategories() ? items : items.slice(0, 4);
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.products().length / this.pageSize)));

  readonly pagedProducts = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.products().slice(start, start + this.pageSize);
  });

  readonly resultRange = computed(() => {
    const total = this.products().length;
    if (total === 0) {
      return '0';
    }
    const start = (this.page() - 1) * this.pageSize + 1;
    const end = Math.min(this.page() * this.pageSize, total);
    return `${start}-${end}`;
  });

  readonly priceBounds = computed(() => {
    const facets = this.facets();
    if (!facets || facets.maxPrice <= 0) {
      return null;
    }
    const min = Math.floor(facets.minPrice);
    const max = Math.ceil(facets.maxPrice);
    if (max <= min) {
      return { min: 0, max };
    }
    return { min, max };
  });

  readonly sliderFrom = computed(() => this.priceFrom() ?? this.priceBounds()?.min ?? 0);
  readonly sliderTo = computed(() => this.priceTo() ?? this.priceBounds()?.max ?? 0);

  readonly priceFill = computed(() => {
    const bounds = this.priceBounds();
    if (!bounds) {
      return { start: 0, end: 100, width: 100 };
    }
    const { min, max } = bounds;
    const span = Math.max(max - min, 1);
    const from = this.sliderFrom();
    const to = this.sliderTo();
    return {
      start: ((from - min) / span) * 100,
      end: ((to - min) / span) * 100,
      width: ((to - from) / span) * 100,
    };
  });

  readonly priceDrag = signal<'from' | 'to' | null>(null);
  private priceTrack: HTMLElement | null = null;

  readonly activeFilters = computed<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    const current = this.category();
    if (current) {
      chips.push({ id: `category:${current.slug}`, kind: 'category', category: current });
    }
    if (this.saleOnly()) {
      chips.push({ id: 'sale', kind: 'sale', labelKey: 'SHOP.SALE_ONLY' });
    }
    const rating = this.minRating();
    if (rating != null) {
      chips.push({
        id: `rating:${rating}`,
        kind: 'rating',
        labelKey: 'SHOP.RATING_CHIP',
        labelParams: { min: rating },
      });
    }
    const bounds = this.priceBounds();
    const from = this.committedMinPrice();
    const to = this.committedMaxPrice();
    const priceActive =
      !!bounds &&
      ((from != null && from !== bounds.min) || (to != null && to !== bounds.max));
    if (priceActive && bounds) {
      chips.push({
        id: 'price',
        kind: 'price',
        labelKey: 'SHOP.PRICE_CHIP',
        labelParams: {
          from: from ?? bounds.min,
          to: to ?? bounds.max,
        },
      });
    }
    return chips;
  });

  ratingCount(min: number): number {
    return this.facets()?.ratings.find((entry) => entry.min === min)?.count ?? 0;
  }

  constructor() {
    combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(([params, query]) => {
      const sort = query.get('sort');
      if (sort === 'price-asc' || sort === 'price-desc' || sort === 'featured') {
        this.sort.set(sort);
      }
      this.saleOnly.set(query.get('saleOnly') === 'true');
      const minRating = Number(query.get('minRating'));
      this.minRating.set(Number.isFinite(minRating) && minRating > 0 ? minRating : null);
      const minPrice = Number(query.get('minPrice'));
      const maxPrice = Number(query.get('maxPrice'));
      const parsedMin = Number.isFinite(minPrice) && query.get('minPrice') != null ? minPrice : null;
      const parsedMax = Number.isFinite(maxPrice) && query.get('maxPrice') != null ? maxPrice : null;
      const dummyRange = parsedMin === 0 && parsedMax === 1;
      this.committedMinPrice.set(dummyRange ? null : parsedMin);
      this.committedMaxPrice.set(dummyRange ? null : parsedMax);
      if (!this.priceDrag()) {
        this.priceFrom.set(dummyRange ? null : parsedMin);
        this.priceTo.set(dummyRange ? null : parsedMax);
      }
      const page = Number(query.get('page'));
      this.page.set(Number.isFinite(page) && page > 0 ? Math.floor(page) : 1);
      this.searchText.set(query.get('q')?.trim() ?? '');
    });

    effect(() => {
      const slug = this.slug();
      const queryText = this.searchText().trim().toLowerCase();
      const sort = this.sort();
      const saleOnly = this.saleOnly();
      const minRating = this.minRating();
      const minPrice = this.usablePriceFilter(this.committedMinPrice(), this.committedMaxPrice()).min;
      const maxPrice = this.usablePriceFilter(this.committedMinPrice(), this.committedMaxPrice()).max;
      if (slug && this.categories().length > 0 && !this.catalog.categoryBySlug(slug)) {
        this.products.set([]);
        this.loading.set(false);
        return;
      }

      this.loading.set(true);
      this.catalog
        .listProducts({
          category: slug ?? undefined,
          sort: this.toApiSort(sort),
          saleOnly,
          minRating,
          minPrice,
          maxPrice,
          q: queryText || null,
        })
        .subscribe({
          next: (items) => {
            this.products.set(this.sortProducts(items, sort));
            this.clampPage();
            this.loading.set(false);
          },
          error: () => {
            this.products.set([]);
            this.page.set(1);
            this.loading.set(false);
          },
        });
    });
  }

  setPage(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.page()) {
      return;
    }
    this.page.set(page);
    this.syncQueryParams();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  setSort(value: string): void {
    if (value === 'price-asc' || value === 'price-desc' || value === 'featured') {
      this.sort.set(value);
      this.page.set(1);
      this.syncQueryParams();
    }
  }

  openFilters(): void {
    this.filtersOpen.set(true);
  }

  closeFilters(): void {
    this.filtersOpen.set(false);
  }

  toggleSale(checked: boolean): void {
    this.saleOnly.set(checked);
    this.page.set(1);
    this.syncQueryParams();
  }

  toggleCategory(item: Category, checked: boolean): void {
    this.closeFilters();
    if (checked) {
      void this.router.navigate(['/category', item.slug], { queryParamsHandling: 'merge' });
      return;
    }
    if (this.category()?.slug === item.slug) {
      void this.router.navigate(['/shop'], { queryParamsHandling: 'merge' });
    }
  }

  setViewMode(mode: ProductCardVariant): void {
    this.viewMode.set(mode === 'list' ? 'list' : 'card');
  }

  toggleSection(key: 'category' | 'offers' | 'rating' | 'price'): void {
    this.sectionOpen.update((open) => ({ ...open, [key]: !open[key] }));
  }

  setMinRating(value: number): void {
    this.minRating.set(this.minRating() === value ? null : value);
    this.page.set(1);
    this.syncQueryParams();
  }

  onPriceFromInput(value: string): void {
    const bounds = this.priceBounds();
    if (!bounds) {
      return;
    }
    const next = Math.min(Math.max(this.parsePrice(value, bounds.min), bounds.min), this.sliderTo());
    this.priceFrom.set(next);
    this.committedMinPrice.set(next);
    this.page.set(1);
    this.syncQueryParams();
  }

  onPriceToInput(value: string): void {
    const bounds = this.priceBounds();
    if (!bounds) {
      return;
    }
    const next = Math.max(Math.min(this.parsePrice(value, bounds.max), bounds.max), this.sliderFrom());
    this.priceTo.set(next);
    this.committedMaxPrice.set(next);
    this.page.set(1);
    this.syncQueryParams();
  }

  startPriceDrag(handle: 'from' | 'to', event: PointerEvent | MouseEvent, track: HTMLElement): void {
    event.preventDefault();
    event.stopPropagation();
    this.priceTrack = track;
    this.priceDrag.set(handle);
    if ('pointerId' in event && event.currentTarget instanceof HTMLElement) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    this.applyPriceFromPointer(event, track);
  }

  onPriceTrackDown(event: PointerEvent | MouseEvent, track: HTMLElement): void {
    const value = this.pointerToPrice(event, track);
    const handle = Math.abs(value - this.sliderFrom()) <= Math.abs(value - this.sliderTo()) ? 'from' : 'to';
    this.startPriceDrag(handle, event, track);
  }

  onPricePointerMove(event: PointerEvent | MouseEvent): void {
    if (!this.priceDrag() || !this.priceTrack) {
      return;
    }
    this.applyPriceFromPointer(event, this.priceTrack);
  }

  @HostListener('document:mousemove', ['$event'])
  onDocumentMouseMove(event: MouseEvent): void {
    this.onPricePointerMove(event);
  }

  @HostListener('document:mouseup')
  onDocumentMouseUp(): void {
    this.endPriceDrag();
  }

  endPriceDrag(event?: PointerEvent): void {
    if (!this.priceDrag()) {
      return;
    }
    if (event) {
      (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
    }
    this.priceDrag.set(null);
    this.priceTrack = null;
    this.committedMinPrice.set(this.priceFrom());
    this.committedMaxPrice.set(this.priceTo());
    this.page.set(1);
    this.syncQueryParams();
  }

  private applyPriceFromPointer(event: PointerEvent | MouseEvent, track: HTMLElement): void {
    const value = this.pointerToPrice(event, track);
    const handle = this.priceDrag();
    if (handle === 'from') {
      this.priceFrom.set(Math.min(value, this.sliderTo()));
    } else if (handle === 'to') {
      this.priceTo.set(Math.max(value, this.sliderFrom()));
    }
  }

  private pointerToPrice(event: PointerEvent | MouseEvent, track: HTMLElement): number {
    const bounds = this.priceBounds();
    if (!bounds) {
      return 0;
    }
    const { min, max } = bounds;
    const rect = track.getBoundingClientRect();
    const rtl = document.documentElement.dir === 'rtl';
    const ratio = rect.width <= 0
      ? 0
      : rtl
        ? (rect.right - event.clientX) / rect.width
        : (event.clientX - rect.left) / rect.width;
    const raw = min + Math.min(1, Math.max(0, ratio)) * (max - min);
    return Math.round(raw);
  }

  toggleShowMore(): void {
    this.showMoreCategories.update((value) => !value);
  }

  clearFilters(): void {
    this.saleOnly.set(false);
    this.minRating.set(null);
    this.priceFrom.set(null);
    this.priceTo.set(null);
    this.committedMinPrice.set(null);
    this.committedMaxPrice.set(null);
    this.sort.set('featured');
    this.page.set(1);
    this.closeFilters();
    void this.router.navigate(['/shop'], { replaceUrl: true });
  }

  removeFilter(chip: ActiveFilterChip): void {
    switch (chip.kind) {
      case 'category':
        void this.router.navigate(['/shop'], { queryParamsHandling: 'merge' });
        return;
      case 'sale':
        this.toggleSale(false);
        return;
      case 'rating':
        this.minRating.set(null);
        this.page.set(1);
        this.syncQueryParams();
        return;
      case 'price':
        this.priceFrom.set(null);
        this.priceTo.set(null);
        this.committedMinPrice.set(null);
        this.committedMaxPrice.set(null);
        this.page.set(1);
        this.syncQueryParams();
        return;
    }
  }

  private parsePrice(value: string, fallback: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  private normalizePriceRange(): void {
    const from = this.priceFrom();
    const to = this.priceTo();
    if (from != null && to != null && from > to) {
      this.priceFrom.set(to);
      this.priceTo.set(from);
    }
  }

  private usablePriceFilter(
    minPrice: number | null,
    maxPrice: number | null,
  ): { min: number | null; max: number | null } {
    if (minPrice == null && maxPrice == null) {
      return { min: null, max: null };
    }
    if (minPrice === 0 && maxPrice === 1) {
      return { min: null, max: null };
    }
    return { min: minPrice, max: maxPrice };
  }

  private sortProducts(items: Product[], sort: SortKey): Product[] {
    const copy = [...items];
    if (sort === 'price-asc') {
      return copy.sort((a, b) => a.finalPrice - b.finalPrice);
    }
    if (sort === 'price-desc') {
      return copy.sort((a, b) => b.finalPrice - a.finalPrice);
    }
    return copy.sort((a, b) => {
      const best = Number(b.isBestSeller) - Number(a.isBestSeller);
      if (best !== 0) {
        return best;
      }
      return (b.averageRating ?? 0) - (a.averageRating ?? 0);
    });
  }

  private clampPage(): void {
    const total = this.totalPages();
    if (this.page() > total) {
      this.page.set(total);
      this.syncQueryParams();
    }
  }

  private syncQueryParams(): void {
    const bounds = this.priceBounds();
    const from = this.priceFrom();
    const to = this.priceTo();
    const priceTouched =
      !!bounds &&
      ((from != null && from !== bounds.min) || (to != null && to !== bounds.max));
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        sort: this.sort(),
        saleOnly: this.saleOnly() ? 'true' : null,
        minRating: this.minRating(),
        minPrice: priceTouched ? (from ?? bounds?.min ?? null) : null,
        maxPrice: priceTouched ? (to ?? bounds?.max ?? null) : null,
        page: this.page() > 1 ? this.page() : null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private toApiSort(sort: SortKey): ProductSort {
    if (sort === 'price-asc') {
      return 'price_asc';
    }
    if (sort === 'price-desc') {
      return 'price_desc';
    }
    return 'featured';
  }
}