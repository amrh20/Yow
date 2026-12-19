import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';

import { environment } from '../../environments/environment';

export interface TrackOrderItemReview {
  rating: number;
  comment: string;
}

export interface TrackOrderItem {
  productId: string;
  productName: string;
  thumbnail: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  isReviewed?: boolean;
  review?: TrackOrderItemReview;
}

export interface ActiveOrder {
  _id?: string;
  id?: string;
  orderId?: string;
  orderNumber?: string;
  total?: number;
  status?: string;
}

export interface CustomerOrderSummary {
  id: string;
  _id?: string;
  trackOrderId?: string;
  orderNumber?: string;
  createdAt?: string;
  total?: number;
  status: string;
}

export interface TrackOrderResponse {
  id: string;
  _id?: string;
  orderNumber: string;
  status: string;
  createdAt?: string;
  subtotal: number;
  shipping: number;
  total: number;
  items: TrackOrderItem[];
}

export const RECENT_ORDER_KEY = 'yow_recent_order';

/** Default fulfillment timeline (terminal state: Delivered). */
export const ORDER_HAPPY_PATH_STATUSES = [
  'Pending',
  'Processing',
  'Shipped',
  'Delivered',
] as const;

/** Timeline when the order is cancelled (mutually exclusive with Delivered). */
export const ORDER_CANCELLED_TRACK_STATUSES = ['Pending', 'Cancelled'] as const;

/** All API / admin dashboard `OrderStatus` values. */
export const ORDER_TRACK_STATUSES = [
  ...ORDER_HAPPY_PATH_STATUSES,
  'Cancelled',
] as const;

export type OrderTrackStatus = (typeof ORDER_TRACK_STATUSES)[number];

const STATUS_INDEX: Record<string, number> = {
  Pending: 0,
  Processing: 1,
  Shipped: 2,
  Delivered: 3,
  Cancelled: 4,
  pending: 0,
  processing: 1,
  shipped: 2,
  delivered: 3,
  cancelled: 4,
  canceled: 4,
};

@Injectable({ providedIn: 'root' })
export class OrderTrackingService {
  private readonly http = inject(HttpClient);

  getActive(): Observable<ActiveOrder | null> {
    return this.http.get<ActiveOrder | { order?: ActiveOrder } | null>(`${environment.apiUrl}/store/orders/active`).pipe(
      map((body) => {
        if (!body) {
          return null;
        }
        const order = 'order' in body && body.order ? body.order : (body as ActiveOrder);
        const id = orderIdOf(order);
        if (!id) {
          return null;
        }
        return { ...order, id, _id: order._id || id };
      }),
      catchError(() => of(null)),
    );
  }

  listMine(): Observable<CustomerOrderSummary[]> {
    return this.http
      .get<
        | CustomerOrderSummary[]
        | { data?: CustomerOrderSummary[]; orders?: CustomerOrderSummary[] }
      >(`${environment.apiUrl}/store/orders/me`)
      .pipe(
        map((body) => {
          const rows = Array.isArray(body) ? body : (body.orders ?? body.data ?? []);
          return rows
            .map((order) => ({ ...order, id: orderIdOf(order) }))
            .filter((order) => order.id.length > 0);
        }),
      );
  }

  track(orderId: string, phone: string): Observable<TrackOrderResponse> {
    const params = new HttpParams().set('orderId', orderId).set('phone', phone);
    return this.http.get<TrackOrderResponse>(`${environment.apiUrl}/store/track-order`, { params });
  }

  /** Authenticated lookup — no phone required; order must belong to the signed-in customer. */
  trackMine(orderId: string): Observable<TrackOrderResponse> {
    return this.http.get<TrackOrderResponse>(`${environment.apiUrl}/store/orders/${orderId}`);
  }

  statusIndex(status: string): number {
    const trimmed = status.trim();
    const mapped = STATUS_INDEX[trimmed];
    if (mapped !== undefined) {
      return mapped;
    }
    const lower = trimmed.toLowerCase();
    if (lower.includes('cancel')) {
      return 4;
    }
    if (lower.includes('deliver')) {
      return 3;
    }
    if (lower.includes('ship')) {
      return 2;
    }
    if (lower.includes('process')) {
      return 1;
    }
    return 0;
  }

  isCancelledStatus(status: string): boolean {
    return this.statusIndex(status) === 4;
  }
}

function orderIdOf(order: { id?: string; _id?: string; orderNumber?: string; orderId?: string }): string {
  const raw = order.id || order._id || order.orderId || order.orderNumber || '';
  return raw === 'undefined' ? '' : raw;
}