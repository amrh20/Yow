import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { CustomerAuthService } from '../customer-auth.service';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, PageShellComponent],
  templateUrl: './forgot-password.html',
})
export class ForgotPasswordComponent {
  private readonly auth = inject(CustomerAuthService);
  private readonly fb = inject(FormBuilder);

  readonly crumbs: PageCrumb[] = [{ labelKey: 'AUTH.RESET' }];
  readonly sent = signal(false);
  readonly message = signal('');
  readonly loading = signal(false);

  readonly form = this.fb.nonNullable.group({
    mobile: ['', [Validators.required, Validators.pattern(/^[0-9+\s-]{8,}$/)]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const mobile = this.form.getRawValue().mobile;
    this.loading.set(true);
    this.auth.forgotPassword(mobile).subscribe({
      next: (response) => {
        this.message.set(response.message);
        this.sent.set(true);
        this.loading.set(false);
      },
      error: () => {
        this.sent.set(true);
        this.loading.set(false);
      },
    });
  }
}