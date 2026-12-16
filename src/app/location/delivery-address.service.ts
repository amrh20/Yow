import { Injectable, inject, signal } from '@angular/core';

import { CustomerAddress } from '../profile/customer-profile.service';
import { LocationService } from './location.service';

const SELECTED_ADDRESS_KEY = 'yow-delivery-address-id';

@Injectable({ providedIn: 'root' })
export class DeliveryAddressService {
  private readonly location = inject(LocationService);

  private readonly selectedIdSignal = signal<string | null>(localStorage.getItem(SELECTED_ADDRESS_KEY));

  readonly selectedId = this.selectedIdSignal.asReadonly();

  /** Prefer saved selection, then profile default, then first address. */
  resolve(addresses: CustomerAddress[]): CustomerAddress | null {
    if (addresses.length === 0) {
      return null;
    }
    const savedId = this.selectedIdSignal() ?? localStorage.getItem(SELECTED_ADDRESS_KEY);
    return (
      addresses.find((item) => item.id === savedId) ??
      addresses.find((item) => item.isDefault) ??
      addresses[0] ??
      null
    );
  }

  /** Persist selection and push the label into the header location state. */
  select(address: CustomerAddress): void {
    this.selectedIdSignal.set(address.id);
    localStorage.setItem(SELECTED_ADDRESS_KEY, address.id);
    this.location.applyAddress({
      lat: address.latitude,
      lng: address.longitude,
      label: this.formatLabel(address),
    });
  }

  /** Keep header + selection in sync with the profile list (no-op if empty). */
  syncFromAddresses(addresses: CustomerAddress[]): CustomerAddress | null {
    const selected = this.resolve(addresses);
    if (!selected) {
      return null;
    }
    this.select(selected);
    return selected;
  }

  clear(): void {
    this.selectedIdSignal.set(null);
    localStorage.removeItem(SELECTED_ADDRESS_KEY);
  }

  formatLabel(address: CustomerAddress): string {
    const line = [address.mainAddress, address.area, address.city].filter(Boolean).join(', ');
    return line || address.mainAddress || address.city;
  }
}
