import type { EpisodeRef } from '@marvel/shared';

/**
 * Helpers that turn flat credit rows (one per Cast or Crew credit) into the per-title
 * groups the pages show: one entry per Movie, and one per Series with its Episode
 * credits rolled up into a count.
 */

/** One credit row on a Movie, plus the member it contributes (a Character, a Person, a crew role). */
export interface MovieRow {
  movieId: number;
  movieTitle: string;
  releaseDate: string | null;
}

/**
 * One credit row on a Series. `episodeId` is null for a Series-level credit
 * (SeriesRole, SeriesCrew) and set for an Episode credit (EpisodeRole, EpisodeCrew).
 */
export interface SeriesRow {
  seriesId: number;
  seriesTitle: string;
  startYear: number | null;
  endYear: number | null;
  episodeId: number | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  episodeTitle: string | null;
}

/** SQL columns for a {@link SeriesRow} from `Series s` and an optional `Episode e`. */
export const SERIES_COLUMNS = `s.SeriesID AS seriesId, s.Title AS seriesTitle, s.StartYear AS startYear, s.EndYear AS endYear`;
export const EPISODE_COLUMNS = `e.EpisodeID AS episodeId, e.SeasonNumber AS seasonNumber, e.EpisodeNumber AS episodeNumber, e.Title AS episodeTitle`;
export const NO_EPISODE_COLUMNS = `NULL AS episodeId, NULL AS seasonNumber, NULL AS episodeNumber, NULL AS episodeTitle`;
/** Order for a UNION of Series-level and Episode rows: by Series, Series-level credits first. */
export const SERIES_ORDER = `ORDER BY startYear, seriesTitle, seasonNumber, episodeNumber`;

const yearOf = (date: string | null) => (date ? Number(date.slice(0, 4)) : null);

/** Distinct members in first-seen order. */
function addMember<M>(list: M[], seen: Set<string>, member: M, key: (m: M) => string) {
  const k = key(member);
  if (!seen.has(k)) {
    seen.add(k);
    list.push(member);
  }
}

/** Group Movie rows (already sorted) into one entry per Movie with its distinct members. */
export function groupMovies<R extends MovieRow, M>(rows: R[], member: (r: R) => M, key: (m: M) => string) {
  const out = new Map<number, { id: number; title: string; year: number | null; image: null; members: M[]; seen: Set<string> }>();
  for (const r of rows) {
    let g = out.get(r.movieId);
    if (!g) {
      g = { id: r.movieId, title: r.movieTitle, year: yearOf(r.releaseDate), image: null, members: [], seen: new Set() };
      out.set(r.movieId, g);
    }
    addMember(g.members, g.seen, member(r), key);
  }
  return [...out.values()].map(({ seen: _seen, ...g }) => g);
}

/**
 * Group Series rows (already sorted) into one entry per Series: distinct members across
 * Series-level and Episode credits, the number of distinct Episodes credited, and that
 * Episode itself when the credits are exactly one Episode and nothing Series-level.
 */
export function rollUpSeries<R extends SeriesRow, M>(rows: R[], member: (r: R) => M, key: (m: M) => string) {
  type Group = {
    id: number;
    title: string;
    startYear: number | null;
    endYear: number | null;
    image: null;
    members: M[];
    seen: Set<string>;
    episodes: Map<number, EpisodeRef>;
    seriesLevel: boolean;
  };
  const out = new Map<number, Group>();
  for (const r of rows) {
    let g = out.get(r.seriesId);
    if (!g) {
      g = {
        id: r.seriesId,
        title: r.seriesTitle,
        startYear: r.startYear,
        endYear: r.endYear,
        image: null,
        members: [],
        seen: new Set(),
        episodes: new Map(),
        seriesLevel: false,
      };
      out.set(r.seriesId, g);
    }
    addMember(g.members, g.seen, member(r), key);
    if (r.episodeId == null) g.seriesLevel = true;
    else if (!g.episodes.has(r.episodeId)) {
      g.episodes.set(r.episodeId, {
        id: r.episodeId,
        seasonNumber: r.seasonNumber,
        episodeNumber: r.episodeNumber,
        title: r.episodeTitle,
      });
    }
  }
  return [...out.values()].map(({ seen: _seen, episodes, seriesLevel, ...g }) => ({
    ...g,
    episodeCount: episodes.size,
    onlyEpisode: !seriesLevel && episodes.size === 1 ? [...episodes.values()][0]! : null,
  }));
}
