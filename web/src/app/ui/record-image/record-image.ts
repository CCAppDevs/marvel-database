import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Image } from '@marvel/shared';
import { DEFAULT_SHAPE, imageSrc, type ImageShape, type RecordKind } from './placeholder';

/**
 * The Image for a record: its stored picture when it has one, otherwise a generated
 * placeholder for its kind showing its name. Sized by its container; the shape sets the aspect ratio.
 */
@Component({
  selector: 'app-record-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<img
    [src]="src()"
    [alt]="image() ? name() : 'Placeholder image for ' + name()"
    [title]="image()?.credit ?? ''"
    [class]="resolvedShape()"
    loading="lazy"
  />`,
  styles: `
    :host { display: block; }
    img { display: block; width: 100%; height: auto; border-radius: 4px; object-fit: cover; background: var(--velvet-deep); }
    .portrait, .poster { aspect-ratio: 2 / 3; }
    .still { aspect-ratio: 16 / 9; }
  `,
})
export class RecordImage {
  readonly kind = input.required<RecordKind>();
  readonly name = input.required<string>();
  readonly image = input<Image>(null);
  /** Override the kind's usual frame, e.g. a Series shown as a wide still. */
  readonly shape = input<ImageShape | undefined>(undefined);

  protected readonly resolvedShape = computed(() => this.shape() ?? DEFAULT_SHAPE[this.kind()]);
  protected readonly src = computed(() => imageSrc(this.image(), this.kind(), this.name(), this.resolvedShape()));
}
