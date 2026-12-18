import { inject, Pipe } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

import { CatalogService } from '../catalog/catalog.service';

const AR: Record<string, string> = {
  Black: 'أسود',
  Navy: 'كحلي',
  Ivory: 'عاجي',
  Sand: 'رملي',
  Small: 'صغير',
  Large: 'كبير',
  Standard: 'قياسي',
  Size: 'المقاس',
  Color: 'اللون',
  'One size': 'مقاس واحد',
  Home: 'المنزل',
  Work: 'العمل',
};

/** Prefer dedicated locale fields; fall back to legacy "English | العربية". */
export function pickLocaleLabel(value: string, lang: string): string {
  if (!value) {
    return value;
  }
  const sep = value.indexOf('|');
  if (sep < 0) {
    return value;
  }
  const en = value.slice(0, sep).trim();
  const ar = value.slice(sep + 1).trim();
  return lang === 'ar' ? ar || en : en || ar;
}

function pickPair(en: string, ar: string, lang: string): string {
  const english = (en || '').trim();
  const arabic = (ar || '').trim();
  if (english || arabic) {
    return lang === 'ar' ? arabic || english : english || arabic;
  }
  return '';
}

/**
 * Localize a product label by language.
 * Prefer passing nameAr directly (same pattern as categoryLabel).
 * Optional productId enrichs from detail cache when nameAr is missing.
 */
@Pipe({ name: 'productLabel', pure: false })
export class ProductLabelPipe {
  private readonly catalog = inject(CatalogService);
  private readonly translate = inject(TranslateService);

  transform(
    name: string,
    nameAr: string = '',
    productId: string = '',
    field: 'name' | 'description' = 'name',
  ): string {
    const lang = this.translate.getCurrentLang() || 'en';
    const cached = productId ? this.catalog.productById(productId) : undefined;

    if (field === 'description') {
      if (cached) {
        const localized = pickPair(
          cached.descriptionEn || cached.description,
          cached.descriptionAr || nameAr,
          lang,
        );
        return localized || pickLocaleLabel(name, lang);
      }
      return pickPair(name, nameAr, lang) || pickLocaleLabel(name || nameAr, lang);
    }

    if (cached) {
      const localized = pickPair(
        cached.nameEn || cached.name || name,
        cached.nameAr || nameAr,
        lang,
      );
      if (localized) {
        return localized;
      }
    }

    return pickPair(name, nameAr, lang) || pickLocaleLabel(name || nameAr, lang);
  }
}

@Pipe({ name: 'categoryLabel', pure: false })
export class CategoryLabelPipe {
  private readonly translate = inject(TranslateService);

  transform(name: string, nameAr: string): string {
    const lang = this.translate.getCurrentLang() || 'en';
    const localized = pickPair(name, nameAr, lang);
    return localized || pickLocaleLabel(name || nameAr, lang);
  }
}

@Pipe({ name: 'tokenLabel', pure: false })
export class TokenLabelPipe {
  private readonly translate = inject(TranslateService);

  transform(value: string): string {
    if (!value) {
      return value;
    }
    const lang = this.translate.getCurrentLang() || 'en';
    const localized = pickLocaleLabel(value, lang);
    if (lang !== 'ar') {
      return localized;
    }
    return localized
      .split(' / ')
      .map((part) => AR[part] ?? part)
      .join(' / ');
  }
}
