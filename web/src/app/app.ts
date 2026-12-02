import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/**
 * The app shell: a nav that floats over the top of every page, then the routed page.
 * Pages start at the top of the window and pad themselves by `--below-nav`, so a hero's
 * backdrop runs up behind the nav with no gap above it.
 */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="nav">
      <a class="mark" routerLink="/">Marvel Database</a>
      <nav aria-label="Main">
        <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Home</a>
        <a routerLink="/people" routerLinkActive="active">People</a>
        <a routerLink="/characters" routerLinkActive="active">Characters</a>
      </nav>
    </header>
    <main>
      <router-outlet />
    </main>
  `,
  styles: `
    .nav {
      position: absolute; top: 0; left: 0; right: 0; z-index: 3;
      display: flex; justify-content: space-between; align-items: center; gap: 16px;
      padding: 18px var(--gutter);
    }
    .mark {
      font: 28px/1 var(--font-display); letter-spacing: 0.12em; color: var(--amber); white-space: nowrap;
      padding: 6px 14px; border: 2px solid var(--amber); border-radius: 6px;
      box-shadow: 0 0 0 4px var(--velvet), 0 0 0 6px rgba(255, 200, 87, 0.5);
    }
    nav { display: flex; gap: 26px; font-size: 16px; letter-spacing: 0.04em; }
    nav a.active { color: var(--amber); }
    main { display: block; padding-bottom: 48px; }
    @media (max-width: 760px) {
      .nav { padding-top: 14px; padding-bottom: 14px; }
      .mark { font-size: 22px; padding: 6px 10px; letter-spacing: 0.08em; }
      nav { gap: 14px; font-size: 15px; }
    }
    @media (max-width: 420px) {
      nav a:first-child { display: none; } /* the mark already links home */
    }
  `,
})
export class App {}
