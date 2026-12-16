import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { CustomerAuthService } from '../../auth/customer-auth.service';
import { CartService } from '../../cart/cart.service';
import { CheckoutService, GuestCheckoutPayload, UserCheckoutPayload } from '../../cart/checkout.service';
import { ProductLabelPipe, TokenLabelPipe } from '../../i18n/localize';
import { attachAddressMap } from '../../location/address-map';
import { DeliveryAddressService } from '../../location/delivery-address.service';
import { CustomerAddress, CustomerProfileService } from '../../profile/customer-profile.service';
import { CitySelectComponent } from '../../shared/city-select';
import { ToastService } from '../../ui/toast.service';

@Component({
  selector: 'app-checkout',
  imports: [DecimalPipe, RouterLink, ReactiveFormsModule, TranslatePipe, ProductLabelPipe, TokenLabelPipe, CitySelectComponent, PageShellComponent],
  templateUrl: './checkout.html',
})
export class CheckoutComponent implements OnInit {
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(CustomerAuthService);
  private readonly profile = inject(CustomerProfileService);
  private readonly delivery = inject(DeliveryAddressService);
  private readonly checkout = inject(CheckoutService);
  private readonly toast = inject(ToastService);

  readonly crumbs: PageCrumb[] = [{ labelKey: 'NAV.CART', link: '/cart' }, { labelKey: 'CHECKOUT.TITLE' }];
  readonly items = this.cart.items;
  readonly summary = this.cart.summary;

  readonly placing = signal(false);

  readonly savedAddresses = signal<CustomerAddress[]>([]);
  readonly selectedAddressId = signal<string | null>(null);
  readonly showNewAddressForm = signal(!this.auth.isLoggedIn());

  private readonly mapContainer = viewChild<ElementRef<HTMLDivElement>>('mapContainer');
  private readonly mapSearchInput = viewChild<ElementRef<HTMLInputElement>>('mapSearchInput');
  private mapReady = false;

  readonly form = this.fb.nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    phoneNumber: ['', Validators.required],
    city: ['', Validators.required],
    mainAddress: ['', Validators.required],
    area: [''],
    district: [''],
    buildingNumber: [''],
    floor: [''],
    apartment: [''],
    postalCode: [''],
    additionalDetails: [''],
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
  }

  ngOnInit(): void {
    if (!this.auth.isLoggedIn()) {
      this.showNewAddressForm.set(true);
      return;
    }
    this.profile.loadProfile().subscribe({
      next: (profile) => {
        const addresses = profile.addresses ?? [];
        this.savedAddresses.set(addresses);
        const selected = this.delivery.resolve(addresses);
        if (selected) {
          this.selectedAddressId.set(selected.id);
          this.delivery.select(selected);
          this.showNewAddressForm.set(false);
        } else {
          this.showNewAddressForm.set(true);
        }
      },
      error: () => {
        this.showNewAddressForm.set(true);
      },
    });
  }

  toggleNewAddressForm(): void {
    this.showNewAddressForm.set(true);
    this.selectedAddressId.set(null);
    this.mapReady = false;
  }

  selectSavedAddress(id: string): void {
    this.selectedAddressId.set(id);
    this.showNewAddressForm.set(false);
    const address = this.savedAddresses().find((item) => item.id === id);
    if (address) {
      this.delivery.select(address);
    }
  }

  placeOrder(): void {
    if (this.items().length === 0 || this.placing()) {
      return;
    }

    if (this.auth.isLoggedIn()) {
      const payload = this.userPayload();
      if (!payload) {
        return;
      }
      this.placing.set(true);
      this.checkout.checkoutUser(payload).subscribe({
        next: (order) => this.onOrderPlaced(order.id),
        error: (error: unknown) => this.onOrderFailed(error),
      });
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.placing.set(true);
    this.checkout.checkoutGuest(this.guestPayload()).subscribe({
      next: (order) => this.onOrderPlaced(order.id),
      error: (error: unknown) => this.onOrderFailed(error),
    });
  }

  private userPayload(): UserCheckoutPayload | null {
    if (!this.showNewAddressForm() && this.selectedAddressId()) {
      const address = this.savedAddresses().find((item) => item.id === this.selectedAddressId());
      return {
        addressId: this.selectedAddressId() ?? undefined,
        latitude: address?.latitude,
        longitude: address?.longitude,
      };
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return null;
    }
    const value = this.form.getRawValue();
    return {
      saveAddress: true,
      latitude: value.latitude ?? undefined,
      longitude: value.longitude ?? undefined,
      address: {
        phoneNumber: value.phoneNumber,
        city: value.city,
        area: value.area || undefined,
        district: value.district || undefined,
        mainAddress: value.mainAddress,
        additionalDetails: value.additionalDetails || undefined,
        buildingNumber: value.buildingNumber || undefined,
        floor: value.floor || undefined,
        apartment: value.apartment || undefined,
        postalCode: value.postalCode || undefined,
        latitude: value.latitude ?? undefined,
        longitude: value.longitude ?? undefined,
      },
    };
  }

  private guestPayload(): GuestCheckoutPayload {
    const value = this.form.getRawValue();
    return {
      firstName: value.firstName,
      lastName: value.lastName,
      phone: value.phoneNumber,
      city: value.city,
      area: value.area || undefined,
      district: value.district || undefined,
      street: value.mainAddress,
      additionalDetails: value.additionalDetails || undefined,
      building: value.buildingNumber || undefined,
      floor: value.floor || undefined,
      apartment: value.apartment || undefined,
      postalCode: value.postalCode || undefined,
      latitude: value.latitude ?? undefined,
      longitude: value.longitude ?? undefined,
      paymentMethod: 'cod',
      items: this.items().map((item) => ({
        productId: item.productId,
        combinationId: item.combinationId,
        quantity: item.quantity,
      })),
    };
  }

  private onOrderPlaced(orderId: string): void {
    this.placing.set(false);
    void this.router.navigate(['/order-success', orderId]);
  }

  private onOrderFailed(error: unknown): void {
    this.placing.set(false);
    const fallback = 'Could not place the order. Check the address and try again.';
    const message =
      error instanceof HttpErrorResponse
        ? (Array.isArray(error.error?.message) ? error.error.message.join(' ') : error.error?.message) ||
          fallback
        : fallback;
    this.toast.showMessage(typeof message === 'string' ? message : fallback);
  }
}