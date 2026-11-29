import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';

import { CustomerAuthService, SKIP_AUTH } from '../auth/customer-auth.service';

let isRefreshing = false;
let refreshTokenSubject = new BehaviorSubject<string | null>(null);

function skipsRefresh(url: string): boolean {
  return (
    url.includes('/store/auth/login') ||
    url.includes('/store/auth/register') ||
    url.includes('/store/auth/refresh')
  );
}

export const customerAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(CustomerAuthService);
  if (req.context.get(SKIP_AUTH)) {
    return next(req);
  }

  const token = CustomerAuthService.readToken();
  const outgoing =
    token && req.url.includes('/store/') && !req.url.includes('/store/auth/')
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || skipsRefresh(req.url)) {
        return throwError(() => error);
      }
      if (!CustomerAuthService.readRefreshToken()) {
        return throwError(() => error);
      }

      if (!isRefreshing) {
        isRefreshing = true;
        refreshTokenSubject.next(null);
        return auth.refreshToken().pipe(
          switchMap((res) => {
            isRefreshing = false;
            refreshTokenSubject.next(res.accessToken);
            return next(req.clone({ setHeaders: { Authorization: `Bearer ${res.accessToken}` } }));
          }),
          catchError((refreshError: unknown) => {
            isRefreshing = false;
            refreshTokenSubject.error(refreshError);
            refreshTokenSubject = new BehaviorSubject<string | null>(null);
            auth.logout();
            return throwError(() => refreshError);
          }),
        );
      }

      return refreshTokenSubject.pipe(
        filter((pending): pending is string => pending !== null),
        take(1),
        switchMap((newToken) =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } })),
        ),
      );
    }),
  );
};
