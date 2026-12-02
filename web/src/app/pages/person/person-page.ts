import { ChangeDetectionStrategy, Component, computed, effect, inject, input, numberAttribute } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { PersonPage, PlayedCharacter } from '@marvel/shared';
import { Billing, type BillingGroup } from '../../ui/billing/billing';
import { Carousel } from '../../ui/carousel/carousel';
import { episodeLabel, formatDate, plural, sentence, yearRange } from '../../ui/format';
import { Hero } from '../../ui/hero/hero';
import { PageStatus } from '../../ui/page-status/page-status';
import { RecordImage } from '../../ui/record-image/record-image';

/** /people/:id: a Person's banner, Cast credits by Movie and Series, and Crew credits. */
@Component({
  selector: 'app-person-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Hero, Carousel, RecordImage, Billing, PageStatus],
  templateUrl: './person-page.html',
})
export class PersonPageComponent {
  /** Route param `:id`. */
  readonly id = input.required({ transform: numberAttribute });

  protected readonly page = httpResource<PersonPage>(() => `/api/people/${this.id()}`);
  protected readonly person = computed(() => (this.page.hasValue() ? this.page.value() : undefined));

  protected readonly episodeLabel = episodeLabel;
  protected readonly plural = plural;
  protected readonly yearRange = yearRange;
  protected readonly sentence = sentence;

  protected readonly born = computed(() => {
    const p = this.person();
    return p ? (formatDate(p.birthDate) ?? p.birthYear?.toString() ?? null) : null;
  });
  protected readonly died = computed(() => {
    const p = this.person();
    return p ? (formatDate(p.deathDate) ?? p.deathYear?.toString() ?? null) : null;
  });

  /** Every crew role, followed by the titles it was held on, for the billing block. */
  protected readonly billing = computed<BillingGroup[]>(() => {
    const p = this.person();
    if (!p) return [];
    const byRole = new Map<string, BillingGroup>();
    const add = (role: string, text: string, link: unknown[]) => {
      const group = byRole.get(role) ?? { role, names: [] };
      group.names.push({ text, link });
      byRole.set(role, group);
    };
    for (const m of p.crew.movies) for (const r of m.roles) add(r, m.title, ['/movies', m.id]);
    for (const s of p.crew.series) for (const r of s.roles) add(r, s.title, ['/series', s.id]);
    return [...byRole.values()];
  });

  protected readonly facts = computed(() => {
    const p = this.person();
    if (!p) return [];
    const characters = new Set([...p.cast.movies, ...p.cast.series].flatMap((t) => t.characters.map((c) => c.id)));
    const sum = (list: { episodeCount: number }[]) => list.reduce((n, s) => n + s.episodeCount, 0);
    return [
      { label: 'Movies (cast)', value: p.cast.movies.length },
      { label: 'Series (cast)', value: p.cast.series.length },
      { label: 'Episodes (cast)', value: sum(p.cast.series) },
      { label: 'Characters played', value: characters.size },
      { label: 'Movies (crew)', value: p.crew.movies.length },
      { label: 'Series (crew)', value: p.crew.series.length },
      { label: 'Episodes (crew)', value: sum(p.crew.series) },
    ].filter((f) => f.value > 0);
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const p = this.person();
      if (p) title.setTitle(`${p.name} · Marvel Database`);
    });
  }

  protected voice(c: PlayedCharacter): string {
    return c.isVoice ? ' (voice)' : '';
  }
}
