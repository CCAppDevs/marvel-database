import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Stand-in for pages later tickets build (browse walls, Movie, Series and Episode pages) and unknown URLs. */
@Component({
  selector: 'app-coming-soon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="section page-top">
      <h1 class="page-title">{{ heading() }}</h1>
      <p class="lede">This page isn't built yet. Try one of the samples on the home page.</p>
      <a class="btn ghost" routerLink="/">Back to home</a>
    </section>
  `,
})
export class ComingSoonPage {
  /** From the route's `data.heading`. */
  readonly heading = input('Not showing yet');
}
