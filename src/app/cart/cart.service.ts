import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, forkJoin, map, Observable, of, switchMap, tap } from 'rxjs';

import { environment } from '../../environments/environment';
import { ToastService } from '../ui/toast.service';

export interface CartLine {
  key: string;
  productId: string;
  combinationId: string | null;
  name: string;
  image: string;
  price: number;
  quantity: number;
  variant: string;
}

export interface AppliedCoupon {
  code: string;
  discount: number;
}

export interface CartSummary {
  subtotal: number;
  shipping: number;
  discount: number;
  appliedCoupon: string | null;
  total: number;
  count: number;
}

export interface AddToCartParams {
  productId: string;
  combinationId: string | null;
  quantity: number;
  name: string;
  image: string;
  price: number;
  variant: string;
}

const SHIPPING_FEE = 50;
const STORAGE_KEY = 'yow_guest_cart';
const COUPON_KEY = 'yow_cart_coupon';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly itemsSubject = new BehaviorSubject<CartLine[]>(this.loadFromStorage());
  private readonly couponSubject = new BehaviorSubject<AppliedCoupon | null>(this.loadCoupon());

  readonly items$ = this.itemsSubject.asObservable();
  readonly summary$ = this.items$.pipe(map((items) => this.summarize(items, this.couponSubject.value)));

  readonly items = toSignal(this.items$, { initialValue: [] as CartLine[] });
  readonly summary = toSignal(this.summary$, {
    initialValue: this.summarize([]),
  });
  readonly count = toSignal(this.summary$.pipe(map((summary) => summary.count)), { initialValue: 0 });

  refresh(): Observable<void> {
    this.itemsSubject.next(this.loadFromStorage());
    this.couponSubject.next(this.loadCoupon());
    this.itemsSubject.next(this.itemsSubject.value);
    return of(undefined);
  }

  applyCoupon(code: string): Observable<AppliedCoupon> {
    return this.syncServerCart().pipe(
      switchMap(() => this.http.post<CouponResponse>(`${environment.apiUrl}/store/cart/coupon`, { code })),
      map((response) => this.readCoupon(code, response)),
      tap((coupon) => this.persistCoupon(coupon)),
    );
  }

  removeCoupon(): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/store/cart/coupon`).pipe(
      tap(() => this.persistCoupon(null)),
    );
  }

  addToCart(params: AddToCartParams): Observable<void> {
    const key = this.lineKey(params.productId, params.combinationId);
    const items = [...this.itemsSubject.value];
    const existing = items.find((item) => item.key === key);

    if (existing) {
      existing.quantity += params.quantity;
      existing.price = params.price;
    } else {
      items.push({
        key,
        productId: params.productId,
        combinationId: params.combinationId,
        name: params.name,
        image: params.image,
        price: params.price,
        quantity: params.quantity,
        variant: params.variant,
      });
    }

    this.persist(items);
    this.toast.show({
      productId: params.productId,
      name: params.name,
      image: params.image,
    });
    return of(undefined);
  }

  remove(key: string): Observable<void> {
    const items = this.itemsSubject.value.filter((item) => item.key !== key);
    this.persist(items);
    return of(undefined);
  }

  setQuantity(key: string, quantity: number): Observable<void> {
    if (quantity < 1) {
      return this.remove(key);
    }
    const items = [...this.itemsSubject.value];
    const line = items.find((item) => item.key === key);
    if (!line || line.quantity === quantity) {
      return of(undefined);
    }
    line.quantity = quantity;
    this.persist(items);
    return of(undefined);
  }

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.persistCoupon(null);
    this.itemsSubject.next([]);
  }

  private lineKey(productId: string, combinationId: string | null): string {
    return `${productId}:${combinationId ?? 'base'}`;
  }

  private loadFromStorage(): CartLine[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw) as CartLine[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private persist(items: CartLine[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    this.itemsSubject.next(items);
  }

  private summarize(items: CartLine[], coupon: AppliedCoupon | null = this.couponSubject.value): CartSummary {
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    const shipping = subtotal === 0 ? 0 : SHIPPING_FEE;
    const discount = coupon && subtotal > 0 ? Math.min(Math.max(coupon.discount, 0), subtotal) : 0;
    return {
      subtotal,
      shipping,
      discount,
      appliedCoupon: coupon && subtotal > 0 ? coupon.code : null,
      total: Math.max(0, subtotal + shipping - discount),
      count,
    };
  }

  /** The coupon API prices the server cart, which stays empty until checkout sync. */
  private syncServerCart(): Observable<unknown> {
    const lines = this.itemsSubject.value;
    return this.http.get<ServerCart>(`${environment.apiUrl}/store/cart`).pipe(
      switchMap((cart) => {
        const removals = (cart.items ?? []).map((item) =>
          this.http.delete(`${environment.apiUrl}/store/cart/${item.id}`),
        );
        return removals.length > 0 ? forkJoin(removals) : of(null);
      }),
      switchMap(() =>
        lines.length > 0
          ? forkJoin(
              lines.map((line) =>
                this.http.post(`${environment.apiUrl}/store/cart`, {
                  productId: line.productId,
                  combinationId: line.combinationId ?? undefined,
                  quantity: line.quantity,
                }),
              ),
            )
          : of(null),
      ),
    );
  }

  private readCoupon(requestedCode: string, response: CouponResponse): AppliedCoupon {
    const code = response.code ?? response.couponCode ?? response.appliedCoupon ?? requestedCode;
    const discount = Number(response.discount ?? response.discountAmount ?? response.amount ?? 0);
    return { code, discount: Number.isFinite(discount) ? discount : 0 };
  }

  private loadCoupon(): AppliedCoupon | null {
    try {
      const raw = localStorage.getItem(COUPON_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as AppliedCoupon;
      return parsed?.code ? parsed : null;
    } catch {
      return null;
    }
  }

  private persistCoupon(coupon: AppliedCoupon | null): void {
    if (coupon) {
      localStorage.setItem(COUPON_KEY, JSON.stringify(coupon));
    } else {
      localStorage.removeItem(COUPON_KEY);
    }
    this.couponSubject.next(coupon);
    this.itemsSubject.next(this.itemsSubject.value);
  }
}

interface ServerCart {
  items?: Array<{ id: string }>;
}

interface CouponResponse {
  code?: string;
  couponCode?: string;
  appliedCoupon?: string | null;
  discount?: number;
  discountAmount?: number;
  amount?: number;
}