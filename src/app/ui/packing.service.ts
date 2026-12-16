import { Injectable, signal } from '@angular/core';

export interface PackingPlay {
  id: number;
  image: string;
  from: { left: number; top: number; width: number; height: number };
}

@Injectable({ providedIn: 'root' })
export class PackingService {
  private sequence = 0;
  readonly play = signal<PackingPlay | null>(null);

  pack(image: string, from: DOMRect | null): void {
    const source = from ?? new DOMRect(window.innerWidth / 2 - 40, 120, 80, 80);
    this.play.set({
      id: ++this.sequence,
      image,
      from: {
        left: source.left,
        top: source.top,
        width: Math.max(source.width, 1),
        height: Math.max(source.height, 1),
      },
    });
  }

  clear(): void {
    this.play.set(null);
  }
}
