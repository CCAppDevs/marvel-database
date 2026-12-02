import { Type, type Static } from 'typebox';
import { EpisodeRef, Nullable, Ref } from './common';
import { Image } from './image';

/** A Person who portrays this Character in one title. */
export const Portrayer = Type.Object({
  id: Type.Integer(),
  name: Type.String(),
  isVoice: Type.Boolean(),
});
export type Portrayer = Static<typeof Portrayer>;

/** The Character's Cast credits on one Movie. */
export const CharacterMovie = Type.Object({
  id: Type.Integer({ description: 'MovieID' }),
  title: Type.String(),
  year: Nullable(Type.Integer()),
  image: Image,
  people: Type.Array(Portrayer),
});
export type CharacterMovie = Static<typeof CharacterMovie>;

/** The Character's Cast credits on one Series, Episode credits rolled up. */
export const CharacterSeries = Type.Object({
  id: Type.Integer({ description: 'SeriesID' }),
  title: Type.String(),
  startYear: Nullable(Type.Integer()),
  endYear: Nullable(Type.Integer()),
  image: Image,
  people: Type.Array(Portrayer),
  episodeCount: Type.Integer({ minimum: 0 }),
  onlyEpisode: Nullable(EpisodeRef),
});
export type CharacterSeries = Static<typeof CharacterSeries>;

/** A Death of this Character in a Movie (read-only). */
export const CharacterDeath = Type.Object({
  movie: Ref,
  manner: Nullable(Type.String()),
  cause: Nullable(Type.String()),
  killedBy: Nullable(Ref),
});
export type CharacterDeath = Static<typeof CharacterDeath>;

/** Response of `GET /api/characters/:id`: everything the Character page shows. */
export const CharacterPage = Type.Object({
  id: Type.Integer(),
  name: Type.String(),
  realName: Nullable(Type.String()),
  species: Nullable(Ref),
  description: Nullable(Type.String()),
  isHero: Type.Boolean(),
  teams: Type.Array(Ref),
  image: Image,
  appearances: Type.Object({
    movies: Type.Array(CharacterMovie),
    series: Type.Array(CharacterSeries),
  }),
  deaths: Type.Array(CharacterDeath),
  resurrections: Type.Array(Type.Object({ movie: Ref })),
});
export type CharacterPage = Static<typeof CharacterPage>;
