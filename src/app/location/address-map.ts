import { FormGroup } from '@angular/forms';

import { environment } from '../../environments/environment';
import { EGYPT_GOVERNORATES } from '../shared/city-select';

const CAIRO = { lat: 30.0444, lng: 31.2357 };

let mapsPromise: Promise<typeof google.maps> | null = null;

export function loadGoogleMaps(apiKey: string): Promise<typeof google.maps> {
  if (window.google?.maps?.places) {
    return Promise.resolve(window.google.maps);
  }
  if (!apiKey || apiKey === 'YOUR_API_KEY_HERE') {
    return Promise.reject(new Error('Google Maps API key is not configured'));
  }
  if (!mapsPromise) {
    mapsPromise = new Promise((resolve, reject) => {
      const callbackName = '__yowMapsInit';
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&callback=${callbackName}`;
      script.async = true;
      script.onerror = () => {
        mapsPromise = null;
        reject(new Error('Failed to load Google Maps'));
      };
      (window as unknown as Record<string, () => void>)[callbackName] = () => {
        delete (window as unknown as Record<string, unknown>)[callbackName];
        resolve(window.google.maps);
      };
      document.head.appendChild(script);
    });
  }
  return mapsPromise;
}

export async function attachAddressMap(
  container: HTMLElement,
  input: HTMLInputElement,
  form: FormGroup,
): Promise<void> {
  const maps = await loadGoogleMaps(environment.mapsApiKey);
  const map = new maps.Map(container, {
    center: CAIRO,
    zoom: 12,
    disableDefaultUI: true,
    zoomControl: true,
  });
  const marker = new maps.Marker({ position: CAIRO, map, draggable: true });
  const autocomplete = new maps.places.Autocomplete(input, {
    fields: ['address_components', 'formatted_address', 'geometry'],
    componentRestrictions: { country: 'eg' },
  });

  autocomplete.addListener('place_changed', () => {
    const place = autocomplete.getPlace();
    const location = place.geometry?.location;
    if (!location) {
      return;
    }
    map.setCenter(location);
    map.setZoom(16);
    marker.setPosition(location);
    patchFromPlace(form, place);
  });

  marker.addListener('dragend', () => {
    const position = marker.getPosition();
    if (!position) {
      return;
    }
    new maps.Geocoder().geocode({ location: position }, (results, status) => {
      if (status === 'OK' && results?.[0]) {
        patchFromPlace(form, results[0]);
        return;
      }
      form.patchValue({ latitude: position.lat(), longitude: position.lng() });
    });
  });
}

function patchFromPlace(
  form: FormGroup,
  place: google.maps.places.PlaceResult | google.maps.GeocoderResult,
): void {
  const location = place.geometry?.location;
  const components = place.address_components ?? [];
  const governorate = componentLongName(components, 'administrative_area_level_1');
  const area =
    componentLongName(components, 'sublocality_level_1') ||
    componentLongName(components, 'sublocality') ||
    componentLongName(components, 'neighborhood');
  const city = governorate ? matchGovernorate(governorate) : '';

  form.patchValue({
    mainAddress: place.formatted_address ?? '',
    ...(city ? { city } : {}),
    ...(area ? { area } : {}),
    ...(location ? { latitude: location.lat(), longitude: location.lng() } : {}),
  });
}

function componentLongName(
  components: google.maps.GeocoderAddressComponent[],
  type: string,
): string {
  return components.find((component) => component.types.includes(type))?.long_name ?? '';
}

function matchGovernorate(name: string): string {
  const normalized = name.replace(/governorate/gi, '').trim().toLowerCase();
  return (
    EGYPT_GOVERNORATES.find((governorate) => {
      const candidate = governorate.toLowerCase();
      return candidate === normalized || normalized.includes(candidate) || candidate.includes(normalized);
    }) ?? ''
  );
}
