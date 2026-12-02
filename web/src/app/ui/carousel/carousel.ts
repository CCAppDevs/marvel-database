import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

/**
 * A row of cards that scrolls sideways: arrows move one visible width at a time, edge
 * fades show there is more, and dots show (and jump to) the position. Arrows and dots
 * disappear when the row fits. Project `.card` elements as the content.
 */
@Component({
  selector: 'app-carousel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carousel.html',
  styleUrl: './carousel.scss',
  host: {
    '[class.at-start]': 'atStart()',
    '[class.at-end]': 'atEnd()',
    '[class.wide]': 'wide()',
  },
})
export class Carousel {
  /** Accessible name for the row, e.g. "Movies". */
  readonly label = input.required<string>();
  /** Wider cards, for 16:9 stills. */
  readonly wide = input(false);

  private readonly rail = viewChild.required<ElementRef<HTMLElement>>('rail');

  protected readonly atStart = signal(true);
  protected readonly atEnd = signal(true);
  protected readonly pages = signal<number[]>([]);
  protected readonly current = signal(0);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const rail = this.rail().nativeElement;
      this.update();
      if (typeof ResizeObserver === 'undefined') return; // e.g. jsdom in unit tests
      const observer = new ResizeObserver(() => this.update());
      observer.observe(rail);
      for (const child of Array.from(rail.children)) observer.observe(child);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** One "page" is the visible width less a peek of the previous cards. */
  private pageWidth(): number {
    return Math.max(1, this.rail().nativeElement.clientWidth - 40);
  }

  protected step(direction: -1 | 1): void {
    const rail = this.rail().nativeElement;
    rail.scrollTo({ left: rail.scrollLeft + direction * this.pageWidth() });
  }

  protected goTo(page: number): void {
    const rail = this.rail().nativeElement;
    rail.scrollTo({ left: Math.min(page * this.pageWidth(), rail.scrollWidth - rail.clientWidth) });
  }

  protected update(): void {
    const rail = this.rail().nativeElement;
    const max = rail.scrollWidth - rail.clientWidth;
    const count = max <= 2 ? 1 : 1 + Math.ceil(max / this.pageWidth());
    const atStart = rail.scrollLeft <= 2;
    const atEnd = rail.scrollLeft >= max - 2;
    this.atStart.set(atStart);
    this.atEnd.set(atEnd);
    if (this.pages().length !== (count > 1 ? count : 0)) {
      this.pages.set(count > 1 ? Array.from({ length: count }, (_, i) => i) : []);
    }
    this.current.set(atEnd ? count - 1 : Math.round(rail.scrollLeft / this.pageWidth()));
  }
}
