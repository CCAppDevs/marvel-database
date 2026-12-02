import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Image } from '@marvel/shared';
import { RecordImage } from '../record-image/record-image';
import { DEFAULT_SHAPE, imageSrc, type ImageShape, type RecordKind } from '../record-image/placeholder';

/**
 * The full-width banner every record page opens with: a blurred backdrop of the Image,
 * the poster or portrait, the title, and projected content (`.hero-meta`, `.hero-lede`,
 * `.hero-actions`). Starts directly under the floating nav (padding `--below-nav`).
 */
@Component({
  selector: 'app-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RecordImage],
  template: `
    <div class="backdrop" [style.background-image]="backdrop()"></div>
    <div class="inner">
      <app-record-image
        class="poster"
        [class.wide]="resolvedShape() === 'still'"
        [kind]="kind()"
        [name]="name()"
        [image]="image()"
        [shape]="resolvedShape()"
      />
      <div class="text">
        <h1 class="hero-title">{{ name() }}</h1>
        <ng-content />
      </div>
    </div>
  `,
  styleUrl: './hero.scss',
})
export class Hero {
  readonly kind = input.required<RecordKind>();
  readonly name = input.required<string>();
  readonly image = input<Image>(null);
  readonly shape = input<ImageShape | undefined>(undefined);

  protected readonly resolvedShape = computed(() => this.shape() ?? DEFAULT_SHAPE[this.kind()]);
  protected readonly backdrop = computed(
    () => `url("${imageSrc(this.image(), this.kind(), this.name(), this.resolvedShape())}")`,
  );
}
