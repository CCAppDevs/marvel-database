import { Type, type Static } from 'typebox';
import { EpisodeRef, Nullable, Ref } from './common';
import { Image } from './image';

/** A Character this Person plays in one title. */
export const PlayedCharacter = Type.Object({
  id: Type.Integer(),
  name: Type.String(),
  isVoice: Type.Boolean(),
});
export type PlayedCharacter = Static<typeof PlayedCharacter>;

/** Cast credits on one Movie, with every Character played in it. */
export const PersonMovieCast = Type.Object({
  id: Type.Integer({ description: 'MovieID' }),
  title: Type.String(),
  year: Nullable(Type.Integer()),
  image: Image,
  characters: Type.Array(PlayedCharacter),
});
export type PersonMovieCast = Static<typeof PersonMovieCast>;

/**
 * Cast credits on one Series: its Series-level credits plus every Episode credit,
 * rolled up so a long run is one entry with an Episode count.
 */
export const PersonSeriesCast = Type.Object({
  id: Type.Integer({ description: 'SeriesID' }),
  title: Type.String(),
  startYear: Nullable(Type.Integer()),
  endYear: Nullable(Type.Integer()),
  image: Image,
  characters: Type.Array(PlayedCharacter),
  episodeCount: Type.Integer({ minimum: 0 }),
  onlyEpisode: Nullable(EpisodeRef),
});
export type PersonSeriesCast = Static<typeof PersonSeriesCast>;

/** Crew credits on one Movie: every crew role held on it. */
export const PersonMovieCrew = Type.Object({
  id: Type.Integer({ description: 'MovieID' }),
  title: Type.String(),
  year: Nullable(Type.Integer()),
  image: Image,
  roles: Type.Array(Type.String()),
});
export type PersonMovieCrew = Static<typeof PersonMovieCrew>;

/** Crew credits on one Series, Episode Crew credits rolled up as for cast. */
export const PersonSeriesCrew = Type.Object({
  id: Type.Integer({ description: 'SeriesID' }),
  title: Type.String(),
  startYear: Nullable(Type.Integer()),
  endYear: Nullable(Type.Integer()),
  image: Image,
  roles: Type.Array(Type.String()),
  episodeCount: Type.Integer({ minimum: 0 }),
  onlyEpisode: Nullable(EpisodeRef),
});
export type PersonSeriesCrew = Static<typeof PersonSeriesCrew>;

/** Response of `GET /api/people/:id`: everything the Person page shows. */
export const PersonPage = Type.Object({
  id: Type.Integer(),
  name: Type.String(),
  birthName: Nullable(Type.String()),
  birthDate: Nullable(Type.String({ description: 'YYYY-MM-DD' })),
  deathDate: Nullable(Type.String({ description: 'YYYY-MM-DD' })),
  birthYear: Nullable(Type.Integer()),
  deathYear: Nullable(Type.Integer()),
  birthPlace: Nullable(Type.String()),
  imdbId: Nullable(Type.String()),
  professions: Type.Array(Ref),
  image: Image,
  cast: Type.Object({
    movies: Type.Array(PersonMovieCast),
    series: Type.Array(PersonSeriesCast),
  }),
  crew: Type.Object({
    movies: Type.Array(PersonMovieCrew),
    series: Type.Array(PersonSeriesCrew),
  }),
});
export type PersonPage = Static<typeof PersonPage>;
