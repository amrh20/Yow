import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap, throwError } from 'rxjs';

import { environment } from '../../environments/environment';

export const STORE_TOKEN_KEY = 'store_token';
export const STORE_REFRESH_TOKEN_KEY = 'store_refresh_token';

export interface CustomerUser {
  fullName: string;
  mobileNumber: string;
}

export interface RegisterPayload {
  fullName: string;
  mobileNumber: string;
  password: string;
}

interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
}

export interface ForgotPasswordResponse {
  message: string;
}

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

@Injectable({ providedIn: 'root' })
export class CustomerAuthService {
  static readonly SKIP_AUTH = SKIP_AUTH;
  static readonly TOKEN_KEY = STORE_TOKEN_KEY;

  private readonly http = inject(HttpClient);
  private readonly session = signal<CustomerUser | null>(this.readStoredUser());

  readonly currentUser = this.session.asReadonly();

  static readToken(): string | null {
    return localStorage.getItem(STORE_TOKEN_KEY);
  }

  static readRefreshToken(): string | null {
    return localStorage.getItem(STORE_REFRESH_TOKEN_KEY);
  }

  private static authContext(): HttpContext {
    return new HttpContext().set(SKIP_AUTH, true);
  }

  private readStoredUser(): CustomerUser | null {
    const raw = localStorage.getItem('store_user');
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as CustomerUser;
      if (parsed.fullName && parsed.mobileNumber) {
        return parsed;
      }
    } catch {
      localStorage.removeItem('store_user');
    }
    return null;
  }

  private saveTokens(tokens: AuthTokenResponse): void {
    localStorage.setItem(STORE_TOKEN_KEY, tokens.accessToken);
    localStorage.setItem(STORE_REFRESH_TOKEN_KEY, tokens.refreshToken);
  }

  private persistUser(user: CustomerUser | null): void {
    if (user) {
      localStorage.setItem('store_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('store_user');
    }
    this.session.set(user);
  }

  register(payload: RegisterPayload): Observable<void> {
    const user: CustomerUser = {
      fullName: payload.fullName.trim(),
      mobileNumber: payload.mobileNumber.trim(),
    };
    return this.http
      .post<AuthTokenResponse>(`${environment.apiUrl}/store/auth/register`, payload, {
        context: CustomerAuthService.authContext(),
      })
      .pipe(
        tap((response) => {
          this.saveTokens(response);
          this.persistUser(user);
        }),
        map(() => undefined),
      );
  }

  login(mobileNumber: string, password: string): Observable<void> {
    const normalizedMobile = mobileNumber.trim();
    return this.http
      .post<AuthTokenResponse>(
        `${environment.apiUrl}/store/auth/login`,
        { mobileNumber: normalizedMobile, password },
        { context: CustomerAuthService.authContext() },
      )
      .pipe(
        tap((response) => {
          this.saveTokens(response);
          const current = this.session();
          this.persistUser({
            fullName: current?.fullName ?? '',
            mobileNumber: normalizedMobile,
          });
        }),
        map(() => undefined),
      );
  }

  forgotPassword(mobileNumber: string): Observable<ForgotPasswordResponse> {
    return this.http.post<ForgotPasswordResponse>(
      `${environment.apiUrl}/store/auth/forgot-password`,
      { mobileNumber: mobileNumber.trim() },
      { context: CustomerAuthService.authContext() },
    );
  }

  applyProfile(fullName: string, mobileNumber: string): void {
    this.persistUser({ fullName, mobileNumber });
  }

  refreshToken(): Observable<AuthTokenResponse> {
    const refreshToken = CustomerAuthService.readRefreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }
    return this.http
      .post<AuthTokenResponse>(
        `${environment.apiUrl}/store/auth/refresh`,
        { refreshToken },
        { context: CustomerAuthService.authContext() },
      )
      .pipe(tap((response) => this.saveTokens(response)));
  }

  logout(): void {
    const accessToken = CustomerAuthService.readToken();
    localStorage.removeItem(STORE_TOKEN_KEY);
    localStorage.removeItem(STORE_REFRESH_TOKEN_KEY);
    this.persistUser(null);
    if (!accessToken) {
      return;
    }
    this.http
      .post(
        `${environment.apiUrl}/store/auth/logout`,
        {},
        {
          context: CustomerAuthService.authContext(),
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      )
      .subscribe({ error: () => undefined });
  }

  isLoggedIn(): boolean {
    return !!CustomerAuthService.readToken();
  }
}