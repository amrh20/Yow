import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';

type InfoPageKey = 'privacy' | 'terms' | 'about';

interface InfoSection {
  titleKey: string;
  bodyKeys: string[];
}

const PAGE_META: Record<
  InfoPageKey,
  { titleKey: string; crumbKey: string; updatedKey: string; introKey: string; sections: InfoSection[] }
> = {
  privacy: {
    titleKey: 'PRIVACY.TITLE',
    crumbKey: 'FOOTER.PRIVACY',
    updatedKey: 'PRIVACY.UPDATED',
    introKey: 'PRIVACY.INTRO',
    sections: [
      { titleKey: 'PRIVACY.S1_TITLE', bodyKeys: ['PRIVACY.S1_P1', 'PRIVACY.S1_P2'] },
      { titleKey: 'PRIVACY.S2_TITLE', bodyKeys: ['PRIVACY.S2_P1', 'PRIVACY.S2_P2'] },
      { titleKey: 'PRIVACY.S3_TITLE', bodyKeys: ['PRIVACY.S3_P1'] },
      { titleKey: 'PRIVACY.S4_TITLE', bodyKeys: ['PRIVACY.S4_P1', 'PRIVACY.S4_P2'] },
      { titleKey: 'PRIVACY.S5_TITLE', bodyKeys: ['PRIVACY.S5_P1'] },
      { titleKey: 'PRIVACY.S6_TITLE', bodyKeys: ['PRIVACY.S6_P1'] },
      { titleKey: 'PRIVACY.S7_TITLE', bodyKeys: ['PRIVACY.S7_P1'] },
    ],
  },
  terms: {
    titleKey: 'TERMS.TITLE',
    crumbKey: 'FOOTER.TERMS',
    updatedKey: 'TERMS.UPDATED',
    introKey: 'TERMS.INTRO',
    sections: [
      { titleKey: 'TERMS.S1_TITLE', bodyKeys: ['TERMS.S1_P1'] },
      { titleKey: 'TERMS.S2_TITLE', bodyKeys: ['TERMS.S2_P1', 'TERMS.S2_P2'] },
      { titleKey: 'TERMS.S3_TITLE', bodyKeys: ['TERMS.S3_P1'] },
      { titleKey: 'TERMS.S4_TITLE', bodyKeys: ['TERMS.S4_P1', 'TERMS.S4_P2'] },
      { titleKey: 'TERMS.S5_TITLE', bodyKeys: ['TERMS.S5_P1'] },
      { titleKey: 'TERMS.S6_TITLE', bodyKeys: ['TERMS.S6_P1'] },
      { titleKey: 'TERMS.S7_TITLE', bodyKeys: ['TERMS.S7_P1'] },
    ],
  },
  about: {
    titleKey: 'ABOUT.TITLE',
    crumbKey: 'FOOTER.ABOUT_US',
    updatedKey: 'ABOUT.UPDATED',
    introKey: 'ABOUT.INTRO',
    sections: [
      { titleKey: 'ABOUT.S1_TITLE', bodyKeys: ['ABOUT.S1_P1', 'ABOUT.S1_P2'] },
      { titleKey: 'ABOUT.S2_TITLE', bodyKeys: ['ABOUT.S2_P1'] },
      { titleKey: 'ABOUT.S3_TITLE', bodyKeys: ['ABOUT.S3_P1', 'ABOUT.S3_P2'] },
      { titleKey: 'ABOUT.S4_TITLE', bodyKeys: ['ABOUT.S4_P1'] },
      { titleKey: 'ABOUT.S5_TITLE', bodyKeys: ['ABOUT.S5_P1'] },
    ],
  },
};

@Component({
  selector: 'app-info-page',
  imports: [RouterLink, TranslatePipe, PageShellComponent],
  templateUrl: './info-page.html',
})
export class InfoPageComponent {
  private readonly route = inject(ActivatedRoute);

  private readonly pageKey = toSignal(
    this.route.data.pipe(map((data) => (data['page'] as InfoPageKey) ?? 'about')),
    { initialValue: 'about' as InfoPageKey },
  );

  readonly meta = computed(() => PAGE_META[this.pageKey()]);

  readonly crumbs = computed<PageCrumb[]>(() => [{ labelKey: this.meta().crumbKey }]);
}
