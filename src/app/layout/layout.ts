import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Component, effect, inject, OnInit, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { AuthDialogService } from '../auth/auth-dialog.service';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { LoginComponent } from '../auth/login/login';
import { CartService } from '../cart/cart.service';
import { CatalogService, Product } from '../catalog/catalog.service';
import { CategoryLabelPipe, ProductLabelPipe } from '../i18n/localize';
import { DeliveryAddressDialogComponent } from '../location/delivery-address-dialog';
import { DeliveryAddressService } from '../location/delivery-address.service';
import { LocationPromptComponent } from '../location/location-prompt';
import { LocationService } from '../location/location.service';
import { CustomerProfileService } from '../profile/customer-profile.service';
import { PackingBagComponent } from '../ui/packing-bag';
import { ToastComponent } from '../ui/toast';
import { WishlistService } from '../wishlist/wishlist.service';

@Component({
  selector: 'app-layout',
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TranslatePipe,
    ToastComponent,
    PackingBagComponent,
    LocationPromptComponent,
    DeliveryAddressDialogComponent,
    LoginComponent,
    CategoryLabelPipe,
    ProductLabelPipe,
    DecimalPipe,
    NgTemplateOutlet,
  ],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class LayoutComponent implements OnInit {
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly auth = inject(CustomerAuthService);
  private readonly authDialog = inject(AuthDialogService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  private readonly profile = inject(CustomerProfileService);
  private readonly catalog = inject(CatalogService);
  private readonly location = inject(LocationService);
  private readonly delivery = inject(DeliveryAddressService);

  readonly currentUser = this.auth.currentUser;

  get isLoggedIn(): boolean {
    return this.auth.isLoggedIn();
  }

  /** First letters of the first and last name, e.g. "Amr Omar" → "AO". */
  get userInitials(): string {
    const parts = (this.currentUser()?.fullName ?? '').trim().split(/\s+/).filter(Boolean);
    const first = parts[0]?.charAt(0) ?? '';
    const last = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? '') : '';
    return (first + last).toUpperCase();
  }

  readonly currentLang = signal('en');
  readonly menuOpen = signal(false);
  readonly searchOpen = signal(false);
  readonly searchQuery = signal('');
  readonly searchCategorySlug = signal<string | null>(null);
  readonly categoryMenuOpen = signal(false);
  readonly suggestions = signal<Product[]>([]);
  readonly suggestionsOpen = signal(false);
  readonly searching = signal(false);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  readonly showAddressDialog = signal(false);
  readonly authDialogOpen = this.authDialog.isOpen;
  readonly cartCount = this.cart.count;
  readonly wishlistCount = this.wishlist.count;
  readonly showLocationPrompt = this.location.showPrompt;
  readonly deliveryAddress = this.location.location;
  readonly categories = this.catalog.categories;
  readonly year = new Date().getFullYear();
  readonly mobileTab = signal(0);

  get mobileTabTransform(): string {
    const sign = this.currentLang() === 'ar' ? -1 : 1;
    return `translateX(${sign * this.mobileTab() * 100}%)`;
  }

  constructor() {
    this.syncMobileTab(this.router.url);
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.syncMobileTab(event.urlAfterRedirects);
        this.suggestionsOpen.set(false);
      });

    this.translate.setFallbackLang('en');
    const saved = localStorage.getItem('yow-lang');
    this.changeLanguage(saved === 'ar' ? 'ar' : 'en');

    effect(() => {
      const user = this.auth.currentUser();
      if (!user) {
        return;
      }
      const addresses = this.profile.addresses();
      if (addresses.length > 0) {
        this.delivery.syncFromAddresses(addresses);
      }
    });
  }

  ngOnInit(): void {
    this.location.ensureRestored();
    this.catalog.loadCategories().subscribe();
    this.cart.refresh().subscribe();
    if (this.auth.isLoggedIn()) {
      this.location.closePrompt();
      this.wishlist.loadWishlist().subscribe();
      this.profile.loadProfile().subscribe({
        next: (account) => {
          this.auth.applyProfile(account.fullName, account.mobileNumber);
        },
      });
    }
  }

  changeLanguage(lang: string): void {
    this.translate.use(lang);
    this.currentLang.set(lang);
    localStorage.setItem('yow-lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }

  toggleLanguage(): void {
    this.changeLanguage(this.currentLang() === 'ar' ? 'en' : 'ar');
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  toggleSearch(): void {
    this.searchOpen.update((open) => !open);
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    const q = value.trim();
    if (q.length < 2) {
      this.suggestions.set([]);
      this.suggestionsOpen.set(false);
      this.searching.set(false);
      return;
    }
    this.suggestionsOpen.set(true);
    this.searching.set(true);
    this.searchTimer = setTimeout(() => this.fetchSuggestions(q), 250);
  }

  closeSuggestions(): void {
    this.suggestionsOpen.set(false);
  }

  toggleCategoryMenu(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.categoryMenuOpen.update((open) => !open);
  }

  selectSearchCategory(slug: string | null, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.searchCategorySlug.set(slug);
    this.categoryMenuOpen.set(false);
    const q = this.searchQuery().trim();
    if (q.length >= 2) {
      this.fetchSuggestions(q);
    }
  }

  searchCategoryLabel(): string {
    const slug = this.searchCategorySlug();
    if (!slug) {
      return this.translate.instant('LAYOUT.ALL_CATEGORIES');
    }
    const category = this.categories().find((item) => item.slug === slug);
    if (!category) {
      return this.translate.instant('LAYOUT.ALL_CATEGORIES');
    }
    return this.currentLang() === 'ar'
      ? category.nameAr || category.name
      : category.nameEn || category.name;
  }

  submitSearch(event: Event): void {
    event.preventDefault();
    this.categoryMenuOpen.set(false);
    this.suggestionsOpen.set(false);
    const q = this.searchQuery().trim();
    const slug = this.searchCategorySlug();
    const commands = slug ? ['/category', slug] : ['/shop'];
    void this.router.navigate(commands, {
      queryParams: { q: q || null, page: null },
    });
  }

  private fetchSuggestions(q: string): void {
    this.searching.set(true);
    this.catalog
      .listProducts({
        q,
        category: this.searchCategorySlug() ?? undefined,
        limit: 6,
      })
      .subscribe({
        next: (items) => {
          if (this.searchQuery().trim() !== q) {
            return;
          }
          this.suggestions.set(items);
          this.searching.set(false);
          this.suggestionsOpen.set(true);
        },
        error: () => {
          this.suggestions.set([]);
          this.searching.set(false);
        },
      });
  }

  scrollTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openLocationPicker(): void {
    if (this.auth.isLoggedIn()) {
      this.location.closePrompt();
      this.showAddressDialog.set(true);
      return;
    }
    this.location.openPrompt();
  }

  closeAddressDialog(): void {
    this.showAddressDialog.set(false);
  }

  closeAuthDialog(): void {
    this.authDialog.close();
  }

  onAuthDialogAuthenticated(): void {
    this.authDialog.complete();
  }

  private syncMobileTab(url: string): void {
    const path = url.split('?')[0].split('#')[0];
    if (path === '/' || path === '') {
      this.mobileTab.set(0);
    } else if (path.startsWith('/shop') || path.startsWith('/category')) {
      this.mobileTab.set(1);
    } else if (path.startsWith('/wishlist')) {
      this.mobileTab.set(2);
    } else if (path.startsWith('/profile') || path.startsWith('/login') || path.startsWith('/register')) {
      this.mobileTab.set(3);
    }
  }
}
