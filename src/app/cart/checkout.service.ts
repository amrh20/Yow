import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, Observable, of, switchMap, tap } from 'rxjs';

import { environment } from '../../environments/environment';
import { CartService } from './cart.service';

export interface GuestCheckoutPayload {
  firstName: string;
  lastName: string;
  phone: string;
  city: string;
  area?: string;
  district?: string;
  street: string;
  additionalDetails?: string;
  building?: string;
  floor?: string;
  apartment?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  paymentMethod: string;
  items: Array<{
    productId: string;
    combinationId: string | null;
    quantity: number;
  }>;
}

export interface UserAddressPayload {
  phoneNumber: string;
  city: string;
  area?: string;
  district?: string;
  mainAddress: string;
  additionalDetails?: string;
  buildingNumber?: string;
  floor?: string;
  apartment?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
}

export interface UserCheckoutPayload {
  addressId?: string;
  address?: UserAddressPayload;
  saveAddress?: boolean;
  latitude?: number;
  longitude?: number;
}

export interface CheckoutResponse {
  id: string;
  orderNumber?: string;
  paymentMethod?: string;
}

interface ServerCart {
  items: Array<{ id: string }>;
}

@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly http = inject(HttpClient);
  private readonly cart = inject(CartService);

  checkoutGuest(payload: GuestCheckoutPayload): Observable<CheckoutResponse> {
    return this.http
      .post<CheckoutResponse>(`${environment.apiUrl}/store/checkout/guest`, payload)
      .pipe(tap(() => this.cart.clear()));
  }

  checkoutUser(payload: UserCheckoutPayload): Observable<CheckoutResponse> {
    return this.syncServerCart().pipe(
      switchMap(() =>
        this.http.post<CheckoutResponse>(`${environment.apiUrl}/store/checkout`, payload),
      ),
      tap(() => this.cart.clear()),
    );
  }

  /** Logged-in checkout reads the server cart, while this storefront keeps lines locally. */
  private syncServerCart(): Observable<unknown> {
    const lines = this.cart.items();
    return this.http.get<ServerCart>(`${environment.apiUrl}/store/cart`).pipe(
      switchMap((cart) => {
        const removals = (cart.items ?? []).map((item) =>
          this.http.delete(`${environment.apiUrl}/store/cart/${item.id}`),
        );
        return removals.length > 0 ? forkJoin(removals) : of(null);
      }),
      switchMap(() =>
        forkJoin(
          lines.map((line) =>
            this.http.post(`${environment.apiUrl}/store/cart`, {
              productId: line.productId,
              combinationId: line.combinationId ?? undefined,
              quantity: line.quantity,
            }),
          ),
        ),
      ),
    );
  }
}
