import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map } from 'rxjs';

import { CatalogService } from '../catalog/catalog.service';
import { resolveAssetUrl } from '../core/assets/asset-url';
import { environment } from '../../environments/environment';
import { Banner, BannerSection, BannerTargetType, GroupedBanners } from './banner.model';

interface BannerResponse {
  id?: string;
  _id?: string;
  section?: string;
  titleEn?: string;
  titleAr?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  imageUrl?: string;
  images?: string[] | null;
  targetType?: string;
  targetId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
  startDate?: string | null;
  endDate?: string | null;
}

@Injectable({ providedIn: 'root' })
export class BannersService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly catalog = inject(CatalogService);

  getBanners(): Observable<GroupedBanners> {
    return this.http.get<GroupedBanners | BannerResponse[]>(`${environment.apiUrl}/store/banners`).pipe(
      map((response) => this.normalizeGrouped(response)),
    );
  }

  handleBannerClick(banner: Banner): void {
    if (banner.targetType === 'NONE' || !banner.targetId) {
      return;
    }

    switch (banner.targetType) {
      case 'PRODUCT':
        void this.router.navigate(['/product', banner.targetId]);
        break;
      case 'CATEGORY': {
        const category =
          this.catalog.categoryById(banner.targetId) ??
          this.catalog.categoryBySlug(banner.targetId);
        void this.router.navigate(['/category', category?.slug ?? banner.targetId]);
        break;
      }
      case 'URL':
        window.open(banner.targetId, '_blank', 'noopener,noreferrer');
        break;
    }
  }

  private normalizeGrouped(response: GroupedBanners | BannerResponse[]): GroupedBanners {
    if (Array.isArray(response)) {
      const grouped: GroupedBanners = {
        HERO: [],
        PROMO_TOP: [],
        MID_BANNER: [],
        BOTTOM_BANNER: [],
      };
      for (const item of response) {
        const banner = this.normalizeBanner(item);
        grouped[banner.section].push(banner);
      }
      return grouped;
    }

    return {
      HERO: (response.HERO ?? []).map((item) => this.normalizeBanner(item)),
      PROMO_TOP: (response.PROMO_TOP ?? []).map((item) => this.normalizeBanner(item)),
      MID_BANNER: (response.MID_BANNER ?? []).map((item) => this.normalizeBanner(item)),
      BOTTOM_BANNER: (response.BOTTOM_BANNER ?? []).map((item) => this.normalizeBanner(item)),
    };
  }

  private normalizeBanner(banner: BannerResponse | Banner): Banner {
    const images = this.normalizeImages(banner.images, banner.imageUrl);
    return {
      id: String(banner.id ?? (banner as BannerResponse)._id ?? ''),
      section: this.normalizeSection(banner.section),
      titleEn: banner.titleEn ?? '',
      titleAr: banner.titleAr ?? '',
      descriptionEn: banner.descriptionEn ?? '',
      descriptionAr: banner.descriptionAr ?? '',
      imageUrl: images[0] ?? '',
      images,
      targetType: this.normalizeTargetType(banner.targetType),
      targetId: banner.targetId == null || banner.targetId === '' ? null : String(banner.targetId),
      sortOrder: Number(banner.sortOrder ?? 0),
      isActive: banner.isActive !== false,
      startDate: banner.startDate ?? null,
      endDate: banner.endDate ?? null,
    };
  }

  private normalizeImages(
    images: string[] | null | undefined,
    imageUrl: string | null | undefined,
  ): string[] {
    const fromArray = Array.isArray(images)
      ? images
          .filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
          .map((url) => resolveAssetUrl(url))
      : [];
    if (fromArray.length > 0) {
      return fromArray;
    }
    const fallback = resolveAssetUrl(imageUrl);
    return fallback ? [fallback] : [];
  }

  private normalizeSection(value: string | undefined): BannerSection {
    switch (value) {
      case 'PROMO_TOP':
      case 'MID_BANNER':
      case 'BOTTOM_BANNER':
      case 'HERO':
        return value;
      default:
        return 'HERO';
    }
  }

  private normalizeTargetType(value: string | undefined): BannerTargetType {
    switch (value) {
      case 'PRODUCT':
      case 'CATEGORY':
      case 'URL':
      case 'NONE':
        return value;
      default:
        return 'NONE';
    }
  }
}
