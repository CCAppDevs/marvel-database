import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';

/** What a record page shows while its GET is loading, or when it failed (404 or otherwise). */
@Component({
  selector: 'app-page-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="section page-top" role="status">
      @if (error(); as err) {
        <h1 class="page-title">{{ notFound() ? 'Not found' : 'Something went wrong' }}</h1>
        <p class="lede">
          {{ notFound() ? 'There is no ' + kind() + ' with that id.' : 'The ' + kind() + ' could not be loaded.' }}
        </p>
        <a class="btn ghost" routerLink="/">Back to home</a>
      } @else {
        <p class="lede">Loading {{ kind() }}…</p>
      }
    </section>
  `,
})
export class PageStatus {
  /** Glossary name of the record, e.g. "Person". */
  readonly kind = input.required<string>();
  readonly error = input<unknown>(undefined);

  protected readonly notFound = computed(() => {
    const err = this.error();
    return err instanceof HttpErrorResponse && err.status === 404;
  });
}
