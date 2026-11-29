import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, map, Observable, of, tap } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';

import { environment } from '../../environments/environment';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { CatalogService, Product, StoreProductListItem } from '../catalog/catalog.service';
import { ToastService } from '../ui/toast.service';

interface WishlistToggleResponse {
  isFavorite: boolean;
  wishlistIds: string[];
  count: number;
}

interface WishlistResponse {
  items: StoreProductListItem[];
  productIds: string[];
}

@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(CustomerAuthService);
  private readonly catalog = inject(CatalogService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  private readonly ids = signal<Set<string>>(new Set());
  private readonly productsSignal = signal<Product[]>([]);

  readonly wishlistIds = this.ids.asReadonly();
  readonly products = this.productsSignal.asReadonly();
  readonly count = computed(() => this.ids().size);

  loadWishlist(): Observable<Product[]> {
    if (!this.auth.isLoggedIn()) {
      this.clear();
      return of([]);
    }

    return this.http.get<WishlistResponse>(`${environment.apiUrl}/store/wishlist`).pipe(
      map((response) => {
        const products = (response.items ?? []).map((item) => this.catalog.mapListItem(item));
        this.ids.set(new Set(response.productIds ?? products.map((product) => product.id)));
        this.productsSignal.set(products);
        return products;
      }),
      catchError(() => {
        this.clear();
        return of([]);
      }),
    );
  }

  isFavorite(productId: string): boolean {
    return this.ids().has(productId);
  }

  toggleFavorite(productId: string): void {
    if (!this.auth.isLoggedIn() || !productId) {
      return;
    }

    const wasFavorite = this.ids().has(productId);
    this.applyOptimistic(productId, !wasFavorite);
    this.toast.showMessage(
      this.translate.instant(wasFavorite ? 'WISHLIST.REMOVED' : 'WISHLIST.ADDED'),
    );

    this.http
      .post<WishlistToggleResponse>(`${environment.apiUrl}/store/wishlist/toggle`, { productId })
      .subscribe({
        next: (response) => {
          this.ids.set(new Set(response.wishlistIds ?? []));
          if (wasFavorite) {
            this.productsSignal.update((items) => items.filter((item) => item.id !== productId));
          }
        },
        error: () => {
          this.applyOptimistic(productId, wasFavorite);
          this.toast.showMessage(this.translate.instant('WISHLIST.ERROR'));
        },
      });
  }

  clear(): void {
    this.ids.set(new Set());
    this.productsSignal.set([]);
  }

  private applyOptimistic(productId: string, favorite: boolean): void {
    this.ids.update((current) => {
      const next = new Set(current);
      if (favorite) {
        next.add(productId);
      } else {
        next.delete(productId);
      }
      return next;
    });
    if (!favorite) {
      this.productsSignal.update((items) => items.filter((item) => item.id !== productId));
    }
  }
}
