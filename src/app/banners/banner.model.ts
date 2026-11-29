export type BannerSection = 'HERO' | 'PROMO_TOP' | 'MID_BANNER' | 'BOTTOM_BANNER';

export type BannerTargetType = 'NONE' | 'PRODUCT' | 'CATEGORY' | 'URL';

export interface Banner {
  id: string;
  section: BannerSection;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  imageUrl: string;
  images: string[];
  targetType: BannerTargetType;
  targetId: string | null;
  sortOrder: number;
  isActive: boolean;
  startDate: string | null;
  endDate: string | null;
}

/** One carousel slide derived from a banner image. */
export interface BannerSlide {
  key: string;
  imageUrl: string;
  banner: Banner;
}

export type GroupedBanners = Record<BannerSection, Banner[]>;
