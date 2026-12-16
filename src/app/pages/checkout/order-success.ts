import { Component, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import confetti from 'canvas-confetti';
import { map } from 'rxjs';

import { PageCrumb, PageShellComponent } from '../../layout/page-shell';
import { RECENT_ORDER_KEY } from '../../orders/order-tracking.service';

@Component({
  selector: 'app-order-success',
  imports: [RouterLink, TranslatePipe, PageShellComponent],
  templateUrl: './order-success.html',
})
export class OrderSuccessComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);

  readonly crumbs: PageCrumb[] = [{ labelKey: 'SUCCESS.TITLE' }];
  readonly copied = signal(false);

  readonly orderId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  ngOnInit(): void {
    const id = this.orderId();
    if (id) {
      localStorage.setItem(RECENT_ORDER_KEY, id);
    }
    this.fireConfetti();
  }

  async copyOrderId(): Promise<void> {
    const id = this.orderId();
    if (!id) {
      return;
    }
    try {
      await navigator.clipboard.writeText(id);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  private fireConfetti(): void {
    const duration = 2800;
    const end = Date.now() + duration;

    confetti({
      particleCount: 80,
      spread: 72,
      startVelocity: 36,
      origin: { y: 0.55 },
      colors: ['#16a34a', '#14532d', '#f5f5f4', '#ca8a04'],
    });

    const frame = (): void => {
      confetti({
        particleCount: 2,
        angle: 60,
        spread: 48,
        startVelocity: 28,
        origin: { x: 0, y: 0.65 },
        colors: ['#16a34a', '#14532d', '#ca8a04'],
      });
      confetti({
        particleCount: 2,
        angle: 120,
        spread: 48,
        startVelocity: 28,
        origin: { x: 1, y: 0.65 },
        colors: ['#16a34a', '#14532d', '#ca8a04'],
      });
      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };
    frame();
  }
}