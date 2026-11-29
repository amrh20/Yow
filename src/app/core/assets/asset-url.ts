import { environment } from '../../../environments/environment';

export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) {
    return '';
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return '';
  }
  if (/^(https?:\/\/|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${environment.apiUrl}${trimmed}`;
  }
  return trimmed;
}