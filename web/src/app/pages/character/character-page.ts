import { ChangeDetectionStrategy, Component, computed, effect, inject, input, numberAttribute } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { CharacterPage, Portrayer } from '@marvel/shared';
import { Carousel } from '../../ui/carousel/carousel';
import { episodeLabel, plural, sentence, yearRange } from '../../ui/format';
import { Hero } from '../../ui/hero/hero';
import { PageStatus } from '../../ui/page-status/page-status';
import { RecordImage } from '../../ui/record-image/record-image';

/** /characters/:id: a Character's banner, appearances by Movie and Series, and fate. */
@Component({
  selector: 'app-character-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Hero, Carousel, RecordImage, PageStatus],
  templateUrl: './character-page.html',
})
export class CharacterPageComponent {
  /** Route param `:id`. */
  readonly id = input.required({ transform: numberAttribute });

  protected readonly page = httpResource<CharacterPage>(() => `/api/characters/${this.id()}`);
  protected readonly character = computed(() => (this.page.hasValue() ? this.page.value() : undefined));

  protected readonly episodeLabel = episodeLabel;
  protected readonly plural = plural;
  protected readonly yearRange = yearRange;
  protected readonly sentence = sentence;

  protected readonly facts = computed(() => {
    const c = this.character();
    if (!c) return [];
    const { movies, series } = c.appearances;
    const people = new Set([...movies, ...series].flatMap((t) => t.people.map((p) => p.id)));
    return [
      { label: 'Movies', value: movies.length },
      { label: 'Series', value: series.length },
      { label: 'Episodes', value: series.reduce((n, s) => n + s.episodeCount, 0) },
      { label: 'Portrayed by', value: plural(people.size, 'Person', 'People') },
      { label: 'Teams', value: c.teams.length },
    ];
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const c = this.character();
      if (c) title.setTitle(`${c.name} · Marvel Database`);
    });
  }

  protected voice(p: Portrayer): string {
    return p.isVoice ? ' (voice)' : '';
  }
}
