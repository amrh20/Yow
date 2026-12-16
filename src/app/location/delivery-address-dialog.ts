import { Component, inject, OnInit, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { AddressFormComponent } from '../profile/address-form';
import { CustomerAddress, CustomerProfileService } from '../profile/customer-profile.service';
import { DeliveryAddressService } from './delivery-address.service';

@Component({
  selector: 'app-delivery-address-dialog',
  imports: [TranslatePipe, AddressFormComponent],
  templateUrl: './delivery-address-dialog.html',
})
export class DeliveryAddressDialogComponent implements OnInit {
  private readonly profile = inject(CustomerProfileService);
  private readonly delivery = inject(DeliveryAddressService);

  readonly closed = output<void>();

  readonly addresses = this.profile.addresses;
  readonly selectedId = this.delivery.selectedId;
  readonly formOpen = signal(false);
  readonly loading = signal(false);

  ngOnInit(): void {
    this.loading.set(true);
    this.profile.loadProfile().subscribe({
      next: (account) => {
        this.loading.set(false);
        this.delivery.syncFromAddresses(account.addresses ?? []);
      },
      error: () => this.loading.set(false),
    });
  }

  select(address: CustomerAddress): void {
    this.delivery.select(address);
    this.closed.emit();
  }

  startAdd(): void {
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
  }

  onSaved(): void {
    this.formOpen.set(false);
    const list = this.addresses();
    const picked = list.find((item) => item.isDefault) ?? list[list.length - 1] ?? null;
    if (picked) {
      this.select(picked);
      return;
    }
    this.delivery.syncFromAddresses(list);
  }

  dismiss(): void {
    this.closed.emit();
  }
}
