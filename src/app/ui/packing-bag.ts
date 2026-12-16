import { Component, ElementRef, HostBinding, effect, inject, signal, viewChild } from '@angular/core';

import { PackingPlay, PackingService } from './packing.service';

const RISE_MS = 520;
const FLY_DELAY_MS = 240;
const TRAVEL_MS = 1200;
const OPEN_MS = 120;
const SINK_MS = 780;
const HOLD_MS = 3000;
const TO_CART_MS = 440;
const HIDDEN_Y = 'translateY(calc(100% + 2.5rem))';
const HIDDEN_Y_MOBILE = 'translateY(calc(100% + 6.5rem))';

@Component({
  selector: 'app-packing-bag',
  templateUrl: './packing-bag.html',
  styleUrl: './packing-bag.scss',
})
export class PackingBagComponent {
  private readonly packing = inject(PackingService);
  private readonly bagRef = viewChild<ElementRef<HTMLElement>>('bag');
  private readonly flyerRef = viewChild<ElementRef<HTMLImageElement>>('flyer');
  private animations: Animation[] = [];
  private timers: ReturnType<typeof setTimeout>[] = [];

  readonly image = signal('');
  readonly showFlyer = signal(false);

  @HostBinding('class.is-playing')
  playing = false;

  constructor() {
    effect(() => {
      const play = this.packing.play();
      if (!play) {
        return;
      }
      this.start(play);
    });
  }

  private start(play: PackingPlay): void {
    this.cancel();
    this.playing = true;
    this.image.set(play.image);
    this.showFlyer.set(!!play.image);
    this.later(() => this.animate(play), 32);
  }

  private animate(play: PackingPlay): void {
    const bag = this.bagRef()?.nativeElement;
    if (!bag || this.packing.play()?.id !== play.id) {
      return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rest = this.restingRect(bag);
    this.animations.push(
      bag.animate(
        [
          { transform: this.hiddenTransform() },
          { transform: 'translateY(-8px)', offset: 0.72 },
          { transform: 'translateY(0)' },
        ],
        { duration: reduceMotion ? 1 : RISE_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
      ),
    );

    const flyer = this.flyerRef()?.nativeElement;
    if (flyer && play.image && !reduceMotion) {
      this.flyIntoBag(bag, flyer, play, rest);
    }

    const landedAt = reduceMotion ? 0 : FLY_DELAY_MS + TRAVEL_MS + OPEN_MS + SINK_MS;
    this.later(() => this.settle(bag, play.id), landedAt + 180);
    this.later(() => this.leave(bag, play.id), landedAt + HOLD_MS);
  }

  private flyIntoBag(bag: HTMLElement, flyer: HTMLImageElement, play: PackingPlay, rest: DOMRect): void {
    const from = play.from;
    flyer.style.left = `${from.left}px`;
    flyer.style.top = `${from.top}px`;
    flyer.style.width = `${from.width}px`;
    flyer.style.height = `${from.height}px`;

    const scale = Math.min((rest.width * 0.7) / from.width, (rest.height * 0.46) / from.height);
    const dx = rest.left + rest.width / 2 - (from.left + from.width / 2);
    const startY = from.top + from.height / 2;
    const rim = rest.top + rest.height * 0.24;
    const mouthY = rim - (from.height * scale) / 2 + rest.height * 0.06 - startY;
    const insideY = rim + (from.height * scale) * 0.55 - startY;
    const liftY = Math.min(mouthY, -rest.height * 0.12);
    const playId = play.id;

    const travel = flyer.animate(
      [
        { transform: 'translate(0px, 0px) scale(1)' },
        { transform: `translate(${dx * 0.28}px, ${liftY}px) scale(0.92)`, offset: 0.38 },
        { transform: `translate(${dx}px, ${mouthY}px) scale(${scale})` },
      ],
      {
        duration: TRAVEL_MS,
        delay: FLY_DELAY_MS,
        easing: 'cubic-bezier(0.33, 0, 0.2, 1)',
        fill: 'forwards',
      },
    );
    this.animations.push(travel);

    travel.finished
      .then(() => {
        if (this.packing.play()?.id !== playId) {
          return;
        }
        bag.classList.add('is-open');
        this.later(() => {
          if (this.packing.play()?.id !== playId) {
            return;
          }
          this.animations.push(
            flyer.animate(
              [
                { transform: `translate(${dx}px, ${mouthY}px) scale(${scale})` },
                { transform: `translate(${dx}px, ${(mouthY + insideY) / 2}px) scale(${scale * 0.9})`, offset: 0.45 },
                { transform: `translate(${dx}px, ${insideY}px) scale(${scale * 0.78})` },
              ],
              {
                duration: SINK_MS,
                easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
                fill: 'forwards',
              },
            ),
          );
        }, OPEN_MS);
      })
      .catch(() => undefined);
  }

  private settle(bag: HTMLElement, id: number): void {
    if (this.packing.play()?.id !== id) {
      return;
    }
    bag.classList.remove('is-open');
    this.animations.push(
      bag.animate(
        [
          { transform: 'translateY(0) scale(1)' },
          { transform: 'translateY(6px) scale(1, 0.97)', offset: 0.45 },
          { transform: 'translateY(0) scale(1)' },
        ],
        { duration: 280, easing: 'ease-out', fill: 'forwards' },
      ),
    );
  }

  private leave(bag: HTMLElement, id: number): void {
    if (this.packing.play()?.id !== id) {
      return;
    }
    const flyer = this.flyerRef()?.nativeElement;
    if (flyer) {
      this.animations.push(
        flyer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }),
      );
    }
    this.flyToCart(bag, id);
  }

  private flyToCart(bag: HTMLElement, id: number): void {
    if (this.packing.play()?.id !== id) {
      return;
    }
    const icon = this.cartIcon();
    if (!icon) {
      this.sinkAway(bag, id);
      return;
    }

    bag.style.transformOrigin = 'center center';
    const rest = bag.getBoundingClientRect();
    const cart = icon.getBoundingClientRect();
    const dx = cart.left + cart.width / 2 - (rest.left + rest.width / 2);
    const dy = cart.top + cart.height / 2 - (rest.top + rest.height / 2);

    const flight = bag.animate(
      [
        { transform: 'translate(0px, 0px) scale(1)', opacity: 1, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
        { transform: `translate(${dx}px, ${dy}px) scale(1)`, opacity: 1, offset: 0.7, easing: 'ease-in' },
        { transform: `translate(${dx}px, ${dy}px) scale(0)`, opacity: 0 },
      ],
      { duration: TO_CART_MS, fill: 'forwards' },
    );
    this.animations.push(flight);
    bag.getAnimations().forEach((animation) => {
      if (animation !== flight) {
        animation.cancel();
      }
    });
    flight.finished
      .then(() => {
        if (this.packing.play()?.id !== id) {
          return;
        }
        bag.style.transformOrigin = '';
        icon.animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.28)', offset: 0.4 },
            { transform: 'scale(1)' },
          ],
          { duration: 280, easing: 'ease-out' },
        );
        this.finish(id);
      })
      .catch(() => this.finish(id));
  }

  private sinkAway(bag: HTMLElement, id: number): void {
    const hide = bag.animate(
      [
        { transform: 'translateY(0)', opacity: 1 },
        { transform: this.hiddenTransform(), opacity: 0 },
      ],
      { duration: 360, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
    );
    this.animations.push(hide);
    hide.finished.then(() => this.finish(id)).catch(() => this.finish(id));
  }

  private finish(id: number): void {
    if (this.packing.play()?.id !== id) {
      return;
    }
    this.playing = false;
    this.showFlyer.set(false);
    this.packing.clear();
    this.cancel();
  }

  private hiddenTransform(): string {
    return window.matchMedia('(max-width: 767px)').matches ? HIDDEN_Y_MOBILE : HIDDEN_Y;
  }

  private cartIcon(): HTMLElement | null {
    const icons = [...document.querySelectorAll<HTMLElement>('[data-cart-target]')].filter((icon) => {
      const box = icon.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    });
    return icons.find((icon) => !icon.closest('[aria-label="Mobile"]')) ?? icons[0] ?? null;
  }

  private restingRect(bag: HTMLElement): DOMRect {
    const previous = bag.style.transform;
    bag.style.transform = 'none';
    const rect = bag.getBoundingClientRect();
    bag.style.transform = previous;
    return rect;
  }

  private later(run: () => void, ms: number): void {
    const timer = setTimeout(run, ms);
    this.timers.push(timer);
  }

  private cancel(): void {
    const bag = this.bagRef()?.nativeElement;
    bag?.classList.remove('is-open');
    if (bag) {
      bag.style.transformOrigin = '';
    }
    for (const animation of this.animations) {
      animation.cancel();
    }
    this.animations = [];
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers = [];
  }
}
