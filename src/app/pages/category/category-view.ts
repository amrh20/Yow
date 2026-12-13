import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { combineLatest, map } from 'rxjs';

import { CatalogService, Product, ProductSort } from '../../catalog/catalog.service';
import { ProductCardComponent, ProductCardVariant } from '../../catalog/product-card';
import { CategoryLabelPipe } from '../../i18n/localize';

type SortKey = 'featured' | 'price-asc' | 'price-desc';

@Component({
  selector: 'app-category-view',
  imports: [RouterLink, ProductCardComponent, TranslatePipe, CategoryLabelPipe],
  templateUrl: './category-view.html',
})
export class CategoryViewComponent {
  private readonly catalog = inject(CatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly categories = this.catalog.categories;
  readonly sort = signal<SortKey>('featured');
  readonly saleOnly = signal(false);
  readonly filtersOpen = signal(false);
  readonly viewMode = signal<ProductCardVariant>('card');
  readonly products = signal<Product[]>([]);
  readonly loading = signal(false);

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

  constructor() {
    combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(([params, query]) => {
      const sort = query.get('sort');
      if (sort === 'price-asc' || sort === 'price-desc' || sort === 'featured') {
        this.sort.set(sort);
      }
      this.saleOnly.set(query.get('saleOnly') === 'true');
    });

    effect(() => {
      const slug = this.slug();
      const sort = this.sort();
      const saleOnly = this.saleOnly();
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
        })
        .subscribe({
          next: (items) => {
            this.products.set(items);
            this.loading.set(false);
          },
          error: () => {
            this.products.set([]);
            this.loading.set(false);
          },
        });
    });
  }

  setSort(value: string): void {
    if (value === 'price-asc' || value === 'price-desc' || value === 'featured') {
      this.sort.set(value);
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
    this.syncQueryParams();
  }

  setViewMode(mode: ProductCardVariant): void {
    this.viewMode.set(mode === 'list' ? 'list' : 'card');
  }

  private syncQueryParams(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        sort: this.sort(),
        saleOnly: this.saleOnly() ? 'true' : null,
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