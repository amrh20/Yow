import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';

import { resolveAssetUrl } from '../core/assets/asset-url';
import { environment } from '../../environments/environment';

export interface Category {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  nameEn?: string;
  image: string;
  backgroundImage?: string | null;
}

export interface ProductOption {
  name: string;
  values: string[];
}

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  /** Selling price (same as `finalPrice`). */
  price: number;
  basePrice: number;
  finalPrice: number;
  compareAt: number | null;
  isBestSeller: boolean;
  isNewProduct: boolean;
  isHotDealActive: boolean;
  hotDealEndDate?: string;
  discountPercentage: number | null;
  image: string;
  /** Category card background shown behind the product image on storefront cards. */
  backgroundImage?: string | null;
  images: string[];
  description: string;
  nameAr: string;
  nameEn?: string;
  descriptionAr: string;
  descriptionEn?: string;
  categoryAr?: string;
  categoryEn?: string;
  options: ProductOption[];
  variants: ProductVariant[];
  /** First available combination. Used when adding from a product card. */
  defaultCombinationId?: string | null;
  stockDistribution?: { yow?: number };
  variantGroups?: VariantGroup[];
  combinations?: ProductCombination[];
  hasVariants?: boolean;
  averageRating?: number;
  reviewsCount?: number;
  commentsCount?: number;
}

export interface VariantGroup {
  id: string;
  name: string;
  options: { id: string; label: string; name: string; hexCode?: string }[];
}

export interface ProductCombination {
  id: string;
  label: string;
  skuMapping: Record<string, string>;
  price: number;
  finalPrice: number;
  compareAt: number | null;
  isAvailable: boolean;
  stockDistribution?: { yow?: number };
}

export interface ProductDetail extends Product {
  variantGroups: VariantGroup[];
  combinations: ProductCombination[];
}

interface StoreCategoryResponse {
  id: string;
  name: string;
  nameEn?: string;
  nameAr?: string;
  slug: string;
  imageUrl?: string | null;
  image?: string | null;
  thumbnail?: string | null;
  backgroundImage?: string | null;
  backgroundImageUrl?: string | null;
}

export interface StoreProductListItem {
  id: string;
  name: string;
  nameEn?: string;
  nameAr?: string;
  thumbnail: string;
  category: string;
  categoryEn?: string;
  categoryAr?: string;
  backgroundImage?: string | null;
  price: number;
  discountValue?: number | null;
  finalPrice: number;
  isBestSeller?: boolean;
  isNewProduct?: boolean;
  isHotDealActive?: boolean;
  hotDealEndDate?: string;
  discountPercentage?: number | null;
  defaultCombinationId?: string | null;
  hasVariants?: boolean;
  variants?: VariantGroup[];
  combinations?: Array<{ id: string }>;
  averageRating?: number;
  reviewsCount?: number;
  commentsCount?: number;
}

interface StoreProductListResponse {
  items: StoreProductListItem[];
  facets?: CatalogFacets;
}

interface StoreProductDetailResponse {
  id: string;
  name: string;
  nameEn?: string;
  nameAr?: string;
  category: string;
  categoryEn?: string;
  categoryAr?: string;
  backgroundImage?: string | null;
  price: number;
  discountValue: number | null;
  finalPrice: number;
  isBestSeller?: boolean;
  isNewProduct?: boolean;
  isHotDealActive?: boolean;
  hotDealEndDate?: string;
  discountPercentage?: number | null;
  description: string;
  descriptionEn?: string;
  descriptionAr?: string;
  media: Array<{ url: string; isThumbnail: boolean }>;
  variants: VariantGroup[];
  combinations: Array<{
    id: string;
    label: string;
    skuMapping: Record<string, string>;
    price: number;
    discountValue: number | null;
    finalPrice: number;
    isAvailable: boolean;
    stockDistribution?: { yow?: number };
  }>;
  stockDistribution?: { yow?: number };
  averageRating?: number;
  reviewsCount?: number;
  commentsCount?: number;
}

export type ProductSort = 'featured' | 'price_asc' | 'price_desc';

export interface CatalogFacets {
  minPrice: number;
  maxPrice: number;
  ratings: Array<{ min: number; count: number }>;
}

export interface ProductListQuery {
  category?: string | null;
  sort?: ProductSort;
  saleOnly?: boolean;
  promotionsOnly?: boolean;
  limit?: number;
  minRating?: number | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  q?: string | null;
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly categoriesSignal = signal<Category[]>([]);
  private readonly productCache = signal<Map<string, ProductDetail>>(new Map());

  readonly categories = this.categoriesSignal.asReadonly();
  readonly productFacets = signal<CatalogFacets | null>(null);

  loadCategories(): Observable<Category[]> {
    return this.http.get<StoreCategoryResponse[]>(`${environment.apiUrl}/store/categories`).pipe(
      map((items) =>
        items.map((item) => {
          const backgroundImage = resolveAssetUrl(
            item.backgroundImage || item.backgroundImageUrl,
          );
          return {
            id: item.id,
            slug: item.slug,
            name: item.nameEn || item.name,
            nameEn: item.nameEn || item.name,
            nameAr: item.nameAr || '',
            image: resolveAssetUrl(item.imageUrl || item.image || item.thumbnail),
            backgroundImage: backgroundImage || null,
          };
        }),
      ),
      tap((items) => this.categoriesSignal.set(items)),
    );
  }

  listProducts(query: ProductListQuery): Observable<Product[]> {
    let params = new HttpParams();
    if (query.category) {
      params = params.set('category', query.category);
    }
    if (query.sort) {
      params = params.set('sort', query.sort);
    }
    if (query.saleOnly) {
      params = params.set('saleOnly', 'true');
    }
    if (query.promotionsOnly) {
      params = params.set('promotionsOnly', 'true');
    }
    if (query.limit) {
      params = params.set('limit', String(query.limit));
    }
    if (query.minRating != null) {
      params = params.set('minRating', String(query.minRating));
    }
    if (query.minPrice != null) {
      params = params.set('minPrice', String(query.minPrice));
    }
    if (query.maxPrice != null) {
      params = params.set('maxPrice', String(query.maxPrice));
    }
    if (query.q?.trim()) {
      params = params.set('q', query.q.trim());
    }

    return this.http
      .get<StoreProductListResponse>(`${environment.apiUrl}/store/products`, { params })
      .pipe(
        tap((response) => {
          if (!response.facets) {
            return;
          }
          if (query.limit) {
            return;
          }
          const prev = this.productFacets();
          const keepBounds =
            prev != null &&
            prev.maxPrice > prev.minPrice &&
            (query.minPrice != null || query.maxPrice != null);
          this.productFacets.set({
            minPrice: keepBounds ? prev.minPrice : response.facets.minPrice,
            maxPrice: keepBounds ? prev.maxPrice : response.facets.maxPrice,
            ratings: response.facets.ratings,
          });
        }),
        map((response) => response.items.map((item) => this.toListProduct(item))),
      );
  }

  getProduct(id: string): Observable<ProductDetail> {
    return this.http
      .get<StoreProductDetailResponse>(`${environment.apiUrl}/store/products/${id}`)
      .pipe(
        map((response) => this.toDetailProduct(response)),
        tap((product) => {
          this.productCache.update((cache) => {
            const next = new Map(cache);
            next.set(id, product);
            return next;
          });
        }),
      );
  }

  productById(id: string): ProductDetail | undefined {
    return this.productCache().get(id);
  }

  categoryBySlug(slug: string): Category | undefined {
    return this.categoriesSignal().find((category) => category.slug === slug);
  }

  categoryById(id: string): Category | undefined {
    return this.categoriesSignal().find((category) => category.id === id);
  }

  mapListItem(item: StoreProductListItem): Product {
    return this.toListProduct(item);
  }

  private toListProduct(item: StoreProductListItem): Product {
    const product = this.mapStoreProductFields(item);
    const variantGroups = item.variants ?? [];
    const combinations = (item.combinations ?? []).map((combination) => ({
      id: combination.id,
      label: '',
      skuMapping: {},
      price: product.finalPrice,
      finalPrice: product.finalPrice,
      compareAt: null,
      isAvailable: true,
    }));
    return {
      ...product,
      hasVariants:
        item.hasVariants === true ||
        variantGroups.some((group) => group.options.length > 1) ||
        variantGroups.length > 1 ||
        combinations.length > 1,
      variantGroups,
      combinations,
    };
  }

  private mapStoreProductFields(item: {
    id: string;
    name: string;
    nameEn?: string;
    nameAr?: string;
    category: string;
    categoryEn?: string;
    categoryAr?: string;
    backgroundImage?: string | null;
    price: number;
    finalPrice: number;
    thumbnail?: string;
    description?: string;
    descriptionEn?: string;
    descriptionAr?: string;
    isBestSeller?: boolean;
    isNewProduct?: boolean;
    isHotDealActive?: boolean;
    hotDealEndDate?: string;
    discountPercentage?: number | null;
    defaultCombinationId?: string | null;
    averageRating?: number;
    reviewsCount?: number;
    commentsCount?: number;
  }): Product {
    const basePrice = item.price;
    const finalPrice = item.finalPrice;
    const onSale = finalPrice < basePrice;
    const discountPercentage =
      item.discountPercentage ??
      (onSale ? CatalogService.computeDiscountPercentage(basePrice, finalPrice) : null);
    const backgroundImage = resolveAssetUrl(item.backgroundImage) || null;
    const nameEn = item.nameEn || item.name;
    const nameAr = item.nameAr || '';
    const categoryEn = item.categoryEn || item.category;
    const categoryAr = item.categoryAr || '';
    const descriptionEn = item.descriptionEn || item.description || '';
    const descriptionAr = item.descriptionAr || '';

    return {
      id: item.id,
      name: nameEn,
      nameEn,
      nameAr,
      category: categoryEn,
      categoryEn,
      categoryAr,
      price: finalPrice,
      basePrice,
      finalPrice,
      compareAt: onSale ? basePrice : null,
      isBestSeller: item.isBestSeller ?? false,
      isNewProduct: item.isNewProduct ?? false,
      isHotDealActive: item.isHotDealActive ?? false,
      hotDealEndDate: item.hotDealEndDate,
      discountPercentage,
      defaultCombinationId: item.defaultCombinationId ?? null,
      averageRating: item.averageRating ?? 0,
      reviewsCount: item.reviewsCount ?? 0,
      commentsCount: item.commentsCount ?? 0,
      image: resolveAssetUrl(item.thumbnail ?? ''),
      backgroundImage,
      images: [resolveAssetUrl(item.thumbnail ?? '')],
      description: descriptionEn,
      descriptionEn,
      descriptionAr,
      options: [],
      variants: [],
    };
  }

  private static computeDiscountPercentage(basePrice: number, finalPrice: number): number | null {
    if (finalPrice >= basePrice || basePrice <= 0) {
      return null;
    }
    return Math.round((1 - finalPrice / basePrice) * 100);
  }

  private toDetailProduct(item: StoreProductDetailResponse): ProductDetail {
    const images = item.media.map((entry) => resolveAssetUrl(entry.url));
    const thumbnail = resolveAssetUrl(
      item.media.find((entry) => entry.isThumbnail)?.url ?? item.media[0]?.url ?? '',
    );
    const combinations: ProductCombination[] = item.combinations.map((combination) => ({
      id: combination.id,
      label: combination.label,
      skuMapping: combination.skuMapping,
      price: combination.price,
      finalPrice: combination.finalPrice,
      compareAt:
        combination.finalPrice < combination.price ? combination.price : null,
      isAvailable: combination.isAvailable,
      stockDistribution: combination.stockDistribution,
    }));

    const mapped = this.mapStoreProductFields({
      id: item.id,
      name: item.name,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      category: item.category,
      categoryEn: item.categoryEn,
      categoryAr: item.categoryAr,
      backgroundImage: item.backgroundImage,
      price: item.price,
      finalPrice: item.finalPrice,
      thumbnail: thumbnail,
      description: item.description,
      descriptionEn: item.descriptionEn,
      descriptionAr: item.descriptionAr,
      isBestSeller: item.isBestSeller,
      isNewProduct: item.isNewProduct,
      isHotDealActive: item.isHotDealActive,
      hotDealEndDate: item.hotDealEndDate,
      discountPercentage: item.discountPercentage,
      averageRating: item.averageRating,
      reviewsCount: item.reviewsCount,
      commentsCount: item.commentsCount,
    });

    return {
      ...mapped,
      image: thumbnail,
      images: images.length > 0 ? images : [thumbnail],
      description: item.description,
      descriptionAr: item.description,
      variantGroups: item.variants,
      combinations,
      stockDistribution: item.stockDistribution,
    };
  }
}