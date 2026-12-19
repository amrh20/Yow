import { Injectable, inject, signal } from '@angular/core';

import { CustomerAuthService } from './customer-auth.service';

@Injectable({ providedIn: 'root' })
export class AuthDialogService {
  private readonly auth = inject(CustomerAuthService);
  private readonly open = signal(false);
  private onAuthenticated: (() => void) | null = null;

  readonly isOpen = this.open.asReadonly();

  /**
   * Returns true when the shopper is already signed in.
   * Otherwise opens the login dialog and optionally runs `onAuthenticated` after a successful sign-in.
   */
  ensureLoggedIn(onAuthenticated?: () => void): boolean {
    if (this.auth.isLoggedIn()) {
      return true;
    }
    this.onAuthenticated = onAuthenticated ?? null;
    this.open.set(true);
    return false;
  }

  close(): void {
    this.open.set(false);
    this.onAuthenticated = null;
  }

  complete(): void {
    const next = this.onAuthenticated;
    this.open.set(false);
    this.onAuthenticated = null;
    next?.();
  }
}
