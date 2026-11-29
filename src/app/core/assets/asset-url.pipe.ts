import { Pipe, PipeTransform } from '@angular/core';

import { resolveAssetUrl } from './asset-url';

@Pipe({ name: 'assetUrl', standalone: true })
export class AssetUrlPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return resolveAssetUrl(value);
  }
}