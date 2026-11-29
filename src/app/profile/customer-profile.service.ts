import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { environment } from '../../environments/environment';

export interface CustomerAddress {
  id: string;
  phoneNumber: string;
  city: string;
  area: string;
  district: string;
  mainAddress: string;
  additionalDetails?: string;
  buildingNumber?: string;
  floor?: string;
  apartment?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  isDefault: boolean;
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  mobileNumber: string;
  addresses: CustomerAddress[];
}

export interface AddressDraft {
  phoneNumber: string;
  city: string;
  area: string;
  district: string;
  mainAddress: string;
  additionalDetails?: string;
  buildingNumber?: string;
  floor?: string;
  apartment?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
}

@Injectable({ providedIn: 'root' })
export class CustomerProfileService {
  private readonly http = inject(HttpClient);
  private readonly profileSignal = signal<CustomerProfile | null>(null);

  readonly profile = this.profileSignal.asReadonly();
  readonly addresses = computed(() => this.profileSignal()?.addresses ?? []);

  loadProfile(): Observable<CustomerProfile> {
    return this.http
      .get<CustomerProfile>(`${environment.apiUrl}/store/profile`)
      .pipe(tap((profile) => this.profileSignal.set(profile)));
  }

  addAddress(draft: AddressDraft): Observable<CustomerProfile> {
    return this.http
      .post<CustomerProfile>(`${environment.apiUrl}/store/profile/addresses`, draft)
      .pipe(tap((profile) => this.profileSignal.set(profile)));
  }

  updateAddress(addressId: string, draft: AddressDraft): Observable<CustomerProfile> {
    return this.http
      .patch<CustomerProfile>(`${environment.apiUrl}/store/profile/addresses/${addressId}`, draft)
      .pipe(tap((profile) => this.profileSignal.set(profile)));
  }

  removeAddress(addressId: string): Observable<CustomerProfile> {
    return this.http
      .delete<CustomerProfile>(`${environment.apiUrl}/store/profile/addresses/${addressId}`)
      .pipe(tap((profile) => this.profileSignal.set(profile)));
  }

  setDefaultAddress(addressId: string): Observable<CustomerProfile> {
    return this.http
      .patch<CustomerProfile>(
        `${environment.apiUrl}/store/profile/addresses/${addressId}/default`,
        {},
      )
      .pipe(tap((profile) => this.profileSignal.set(profile)));
  }

  clear(): void {
    this.profileSignal.set(null);
  }
}