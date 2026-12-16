import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { CategoryLabelPipe } from '../i18n/localize';

export interface PageCrumb {
  labelKey?: string;
  label?: string;
  labelAr?: string;
  link?: string | any[];
}

@Component({
  selector: 'app-page-shell',
  imports: [RouterLink, TranslatePipe, CategoryLabelPipe],
  templateUrl: './page-shell.html',
})
export class PageShellComponent {
  readonly crumbs = input<PageCrumb[]>([]);
  /** Skip chrome when the page is embedded (login dialog). */
  readonly bare = input(false);
}
