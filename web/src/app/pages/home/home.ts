import { ChangeDetectionStrategy, Component } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import type { HealthResponse } from '@marvel/shared';
import { Carousel } from '../../ui/carousel/carousel';
import { RecordImage } from '../../ui/record-image/record-image';
import type { RecordKind } from '../../ui/record-image/placeholder';

interface Sample {
  kind: RecordKind;
  path: string;
  id: number;
  name: string;
  note: string;
}

/** Until search and browse exist, Home links to a few sample records. */
const SAMPLES: Sample[] = [
  { kind: 'person', path: '/people', id: 1, name: 'Robert Downey Jr.', note: 'Person · cast' },
  { kind: 'person', path: '/people', id: 37, name: 'Jon Favreau', note: 'Person · cast and crew' },
  { kind: 'person', path: '/people', id: 266, name: 'Sarah Finn', note: 'Person · most credits' },
  { kind: 'character', path: '/characters', id: 1, name: 'Iron Man', note: 'Character' },
  { kind: 'character', path: '/characters', id: 36, name: 'Happy Hogan', note: 'Character' },
];

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Carousel, RecordImage],
  template: `
    <section class="section page-top">
      <h1 class="page-title">Marvel Database</h1>
      <p class="lede">
        The films, series and episodes of the Marvel Cinematic Universe, the people who made them and the characters
        they play.
      </p>
      <p class="status" data-testid="health">
        @if (health.hasValue()) {
          API {{ health.value().ok ? 'ok' : 'not ok' }}: {{ health.value().counts.people }} people,
          {{ health.value().counts.movies }} movies
        } @else if (health.error()) {
          API unreachable
        } @else {
          Checking API...
        }
      </p>
    </section>

    <section class="section">
      <h2>Start here <small>sample records</small></h2>
      <app-carousel label="Sample records">
        @for (s of samples; track s.path + s.id) {
          <div class="card">
            <a [routerLink]="[s.path, s.id]" tabindex="-1"><app-record-image [kind]="s.kind" [name]="s.name" /></a>
            <a class="n" [routerLink]="[s.path, s.id]">{{ s.name }}</a>
            <span class="s">{{ s.note }}</span>
          </div>
        }
      </app-carousel>
    </section>
  `,
  styles: `
    .status { color: var(--muted); font-size: 15px; }
  `,
})
export class HomePage {
  protected readonly samples = SAMPLES;
  protected readonly health = httpResource<HealthResponse>(() => '/api/health');
}
