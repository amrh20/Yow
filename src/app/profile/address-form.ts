import { Component, effect, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

import { attachAddressMap } from '../location/address-map';
import { CitySelectComponent } from '../shared/city-select';
import { AddressDraft, CustomerAddress, CustomerProfileService } from './customer-profile.service';

@Component({
  selector: 'app-address-form',
  imports: [ReactiveFormsModule, TranslatePipe, CitySelectComponent],
  templateUrl: './address-form.html',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class AddressFormComponent {
  private readonly profile = inject(CustomerProfileService);
  private readonly fb = inject(FormBuilder);

  readonly address = input<CustomerAddress | null>(null);
  readonly saved = output<void>();
  readonly cancelled = output<void>();

  private readonly mapContainer = viewChild<ElementRef<HTMLDivElement>>('mapContainer');
  private readonly mapSearchInput = viewChild<ElementRef<HTMLInputElement>>('mapSearchInput');
  private mapReady = false;

  readonly form = this.fb.nonNullable.group({
    phoneNumber: ['', Validators.required],
    city: ['', Validators.required],
    area: [''],
    district: [''],
    mainAddress: ['', Validators.required],
    additionalDetails: [''],
    buildingNumber: [''],
    floor: [''],
    apartment: [''],
    postalCode: [''],
    latitude: [null as number | null],
    longitude: [null as number | null],
  });

  constructor() {
    effect(() => {
      const container = this.mapContainer()?.nativeElement;
      const input = this.mapSearchInput()?.nativeElement;
      if (!container || !input || this.mapReady) {
        return;
      }
      this.mapReady = true;
      void attachAddressMap(container, input, this.form);
    });

    effect(() => {
      const current = this.address();
      this.form.reset({
        phoneNumber: current?.phoneNumber ?? '',
        city: current?.city ?? '',
        area: current?.area ?? '',
        district: current?.district ?? '',
        mainAddress: current?.mainAddress ?? '',
        additionalDetails: current?.additionalDetails ?? '',
        buildingNumber: current?.buildingNumber ?? '',
        floor: current?.floor ?? '',
        apartment: current?.apartment ?? '',
        postalCode: current?.postalCode ?? '',
        latitude: current?.latitude ?? null,
        longitude: current?.longitude ?? null,
      });
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const draft: AddressDraft = {
      phoneNumber: value.phoneNumber,
      city: value.city,
      area: value.area,
      district: value.district,
      mainAddress: value.mainAddress,
      additionalDetails: value.additionalDetails || undefined,
      buildingNumber: value.buildingNumber || undefined,
      floor: value.floor || undefined,
      apartment: value.apartment || undefined,
      postalCode: value.postalCode || undefined,
      latitude: value.latitude ?? undefined,
      longitude: value.longitude ?? undefined,
    };
    const current = this.address();
    const request$ = current
      ? this.profile.updateAddress(current.id, draft)
      : this.profile.addAddress(draft);
    request$.subscribe({
      next: () => this.saved.emit(),
    });
  }
}