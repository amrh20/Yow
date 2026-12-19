import { NgClass } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { CustomerAuthService } from '../auth/customer-auth.service';
import { AddressFormComponent } from './address-form';
import { CustomerAddress, CustomerProfileService } from './customer-profile.service';

@Component({
  selector: 'app-address-list',
  imports: [AddressFormComponent, NgClass, TranslatePipe],
  templateUrl: './address-list.html',
})
export class AddressListComponent implements OnInit {
  private readonly profile = inject(CustomerProfileService);
  private readonly auth = inject(CustomerAuthService);

  readonly addresses = this.profile.addresses;
  readonly editing = signal<CustomerAddress | null>(null);
  readonly formOpen = signal(false);

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.profile.loadProfile().subscribe();
    }
  }

  startAdd(): void {
    this.editing.set(null);
    this.formOpen.set(true);
  }

  startEdit(address: CustomerAddress): void {
    this.editing.set(address);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editing.set(null);
  }

  remove(address: CustomerAddress): void {
    this.profile.removeAddress(address.id).subscribe({
      next: () => {
        if (this.editing()?.id === address.id) {
          this.closeForm();
        }
      },
    });
  }

  setDefault(address: CustomerAddress): void {
    this.profile.setDefaultAddress(address.id).subscribe();
  }
}