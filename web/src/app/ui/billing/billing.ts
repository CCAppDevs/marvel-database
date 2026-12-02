import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** One line of a billing block: a role and the linked names credited in it. */
export interface BillingGroup {
  role: string;
  names: { text: string; link: unknown[] }[];
}

/**
 * The poster credit block: condensed uppercase credits like the foot of a film poster,
 * each role in small type followed by its names in bold.
 */
@Component({
  selector: 'app-billing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <p class="billing">
      @for (group of groups(); track group.role) {
        <span class="role">{{ group.role }}</span>
        @for (name of group.names; track $index; let last = $last) {
          <a class="name" [routerLink]="name.link">{{ name.text }}</a>
          @if (!last) {
            <span class="sep">·</span>
          }
        }
      }
    </p>
  `,
  styles: `
    :host { display: block; padding: 10px var(--gutter) 40px; border-top: 1px solid rgba(255, 200, 87, 0.15); }
    .billing {
      margin: 20px auto 0; max-width: 900px; padding-bottom: 20px; text-align: center;
      font: 15px/1.25 var(--font-body); text-transform: uppercase; letter-spacing: 0.02em; color: var(--meta);
      transform: scaleY(1.35); transform-origin: top;
    }
    .role { font-size: 11px; color: #9c8d8a; margin: 0 4px 0 12px; }
    .name { font-weight: 700; color: var(--silver); }
    .sep { color: var(--mauve); margin: 0 3px; }
  `,
})
export class Billing {
  readonly groups = input.required<BillingGroup[]>();
}
