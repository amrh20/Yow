import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { AssetUrlPipe } from '../core/assets/asset-url.pipe';
import { ProductLabelPipe } from '../i18n/localize';
import { ToastService } from '../ui/toast.service';
import { ReviewsService } from './reviews.service';

@Component({
  selector: 'app-review-modal',
  imports: [FormsModule, TranslatePipe, ProductLabelPipe, AssetUrlPipe],
  templateUrl: './review-modal.html',
})
export class ReviewModalComponent {
  private readonly reviews = inject(ReviewsService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  readonly productId = input.required<string>();
  readonly productName = input.required<string>();
  readonly productThumbnail = input.required<string>();
  readonly orderId = input<string | undefined>(undefined);

  readonly closed = output<void>();
  readonly submitted = output<{ rating: number; comment: string }>();

  readonly rating = signal(0);
  readonly hoverRating = signal(0);
  readonly comment = signal('');
  readonly submitting = signal(false);
  readonly stars = [1, 2, 3, 4, 5] as const;

  displayRating(): number {
    return this.hoverRating() || this.rating();
  }

  setHover(value: number): void {
    this.hoverRating.set(value);
  }

  clearHover(): void {
    this.hoverRating.set(0);
  }

  selectRating(value: number): void {
    this.rating.set(value);
  }

  close(): void {
    if (this.submitting()) {
      return;
    }
    this.closed.emit();
  }

  submit(): void {
    const rating = this.rating();
    if (rating < 1 || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    const comment = this.comment().trim();
    const orderId = this.orderId();

    this.reviews
      .createReview({
        productId: this.productId(),
        ...(orderId ? { orderId } : {}),
        rating,
        ...(comment ? { comment } : {}),
      })
      .subscribe({
        next: () => {
          this.toast.showMessage(this.translate.instant('REVIEWS.SUCCESS'));
          this.submitted.emit({ rating, comment });
          this.submitting.set(false);
          this.closed.emit();
        },
        error: () => {
          this.toast.showMessage(this.translate.instant('REVIEWS.ERROR'));
          this.submitting.set(false);
        },
      });
  }
}
