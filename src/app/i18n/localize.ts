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

/** API often stores bilingual labels as "English | العربية". */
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

@Pipe({ name: 'productLabel', pure: false })
export class ProductLabelPipe {
  private readonly catalog = inject(CatalogService);
  private readonly translate = inject(TranslateService);

  transform(fallback: string, productId: string, field: 'name' | 'description' = 'name'): string {
    const lang = this.translate.getCurrentLang() || 'en';
    const product = this.catalog.productById(productId);
    if (!product) {
      return pickLocaleLabel(fallback, lang);
    }
    const raw =
      lang === 'ar'
        ? field === 'description'
          ? product.descriptionAr
          : product.nameAr
        : field === 'description'
          ? product.description
          : product.name;
    return pickLocaleLabel(raw || fallback, lang);
  }
}

@Pipe({ name: 'categoryLabel', pure: false })
export class CategoryLabelPipe {
  private readonly translate = inject(TranslateService);

  transform(name: string, nameAr: string): string {
    const lang = this.translate.getCurrentLang() || 'en';
    const raw = lang === 'ar' ? nameAr || name : name || nameAr;
    return pickLocaleLabel(raw, lang);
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
