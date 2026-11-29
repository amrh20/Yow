import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

export interface Review {
  id: string;
  productId: string;
  customerId: string;
  customerName: string;
  orderId: string;
  rating: number;
  comment: string;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReviewPayload {
  productId: string;
  orderId?: string;
  rating: number;
  comment?: string;
}

export interface ProductReviewsResponse {
  items: Review[];
  total: number;
  page: number;
  pageSize: number;
  averageRating: number;
  reviewsCount: number;
  commentsCount: number;
  ratingBreakdown: Record<string, number>;
  canReview?: boolean;
  eligibleOrderId?: string | null;
  myReview?: Review | null;
}

@Injectable({ providedIn: 'root' })
export class ReviewsService {
  private readonly http = inject(HttpClient);

  getProductReviews(productId: string, page = 1, pageSize = 10): Observable<ProductReviewsResponse> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('pageSize', String(pageSize));
    return this.http.get<ProductReviewsResponse>(
      `${environment.apiUrl}/store/products/${productId}/reviews`,
      { params },
    );
  }

  createReview(payload: CreateReviewPayload): Observable<Review> {
    return this.http.post<Review>(`${environment.apiUrl}/store/reviews`, payload);
  }
}
