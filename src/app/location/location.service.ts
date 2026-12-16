import { computed, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, map } from 'rxjs';

import { environment } from '../../environments/environment';

export interface UserLocation {
  lat: number;
  lng: number;
  addressString: string;
}

export type LocationPermission = 'unknown' | 'granted' | 'denied' | 'dismissed';

interface LocationState {
  location: UserLocation | null;
  permission: LocationPermission;
}

const LOCATION_KEY = 'yow-location';
const DISMISS_KEY = 'yow-location-dismissed';

@Injectable({ providedIn: 'root' })
export class LocationService {
  private readonly stateSubject = new BehaviorSubject<LocationState>({
    location: null,
    permission: 'unknown',
  });
  private readonly forcePrompt = signal(false);

  readonly state$ = this.stateSubject.asObservable();
  readonly location = toSignal(this.state$.pipe(map((state) => state.location)), {
    initialValue: null as UserLocation | null,
  });
  readonly permission = toSignal(this.state$.pipe(map((state) => state.permission)), {
    initialValue: 'unknown' as LocationPermission,
  });
  /** Auto on first visit, or when the header location control opens the dialog. */
  readonly showPrompt = computed(
    () =>
      this.forcePrompt() ||
      (this.permission() === 'unknown' && this.location() === null),
  );

  constructor() {
    this.restore();
  }

  /** Re-reads storage. Safe to call from the layout after the service has already restored. */
  ensureRestored(): void {
    if (this.stateSubject.value.permission === 'unknown' && this.stateSubject.value.location === null) {
      this.restore();
    }
  }

  /** Opens the location permission dialog (e.g. from the header). */
  openPrompt(): void {
    this.forcePrompt.set(true);
  }

  /** Applies a saved delivery address to the header location state. */
  applyAddress(input: {
    lat?: number | null;
    lng?: number | null;
    label: string;
  }): void {
    const label = input.label.trim();
    const lat = typeof input.lat === 'number' ? input.lat : 0;
    const lng = typeof input.lng === 'number' ? input.lng : 0;
    this.patch({
      location: { lat, lng, addressString: label },
      permission: 'granted',
    });
    this.forcePrompt.set(false);
    this.saveLocationToStorage();
  }

  closePrompt(): void {
    this.forcePrompt.set(false);
  }

  askForLocation(): void {
    if (!navigator.geolocation) {
      this.patch({ permission: 'denied' });
      this.forcePrompt.set(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        void this.applyPosition(position.coords.latitude, position.coords.longitude);
      },
      () => {
        this.patch({ permission: 'denied' });
        this.forcePrompt.set(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  async reverseGeocode(lat: number, lng: number): Promise<string> {
    const key = environment.mapsApiKey;
    if (key && key !== 'YOUR_API_KEY_HERE') {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(key)}`,
      );
      const data = (await response.json()) as {
        results?: { formatted_address?: string }[];
      };
      return data.results?.[0]?.formatted_address ?? '';
    }

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } },
    );
    const data = (await response.json()) as {
      display_name?: string;
      address?: { suburb?: string; neighbourhood?: string; city?: string; town?: string };
    };
    const address = data.address;
    return (
      address?.neighbourhood ||
      address?.suburb ||
      address?.city ||
      address?.town ||
      data.display_name ||
      ''
    );
  }

  saveLocationToStorage(): void {
    const location = this.stateSubject.value.location;
    if (!location) {
      return;
    }
    localStorage.setItem(LOCATION_KEY, JSON.stringify(location));
    localStorage.removeItem(DISMISS_KEY);
  }

  dismissPrompt(): void {
    this.forcePrompt.set(false);
    localStorage.setItem(DISMISS_KEY, '1');
    this.patch({ permission: 'dismissed' });
  }

  private async applyPosition(lat: number, lng: number): Promise<void> {
    let addressString = '';
    try {
      addressString = await this.reverseGeocode(lat, lng);
    } catch {
      addressString = '';
    }
    this.patch({
      location: { lat, lng, addressString },
      permission: 'granted',
    });
    this.forcePrompt.set(false);
    this.saveLocationToStorage();
  }

  private restore(): void {
    const saved = localStorage.getItem(LOCATION_KEY);
    if (saved) {
      try {
        const location = JSON.parse(saved) as UserLocation;
        if (typeof location.lat === 'number' && typeof location.lng === 'number') {
          this.patch({ location, permission: 'granted' });
          return;
        }
      } catch {
        localStorage.removeItem(LOCATION_KEY);
      }
    }
    if (localStorage.getItem(DISMISS_KEY) === '1') {
      this.patch({ permission: 'dismissed' });
    }
  }

  private patch(partial: Partial<LocationState>): void {
    this.stateSubject.next({ ...this.stateSubject.value, ...partial });
  }
}
