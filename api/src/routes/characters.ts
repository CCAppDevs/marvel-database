import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { CharacterPage, ErrorResponse, IdParams } from '@marvel/shared';
import {
  EPISODE_COLUMNS,
  groupMovies,
  NO_EPISODE_COLUMNS,
  rollUpSeries,
  SERIES_COLUMNS,
  SERIES_ORDER,
  type MovieRow,
  type SeriesRow,
} from '../credits';
import type { Db } from '../db';

interface CharacterRow {
  id: number;
  name: string;
  realName: string | null;
  speciesId: number | null;
  speciesName: string | null;
  description: string | null;
  isHero: number;
}
interface PersonCols {
  personId: number;
  personName: string;
  isVoice: number | null;
}

const person = (r: PersonCols) => ({ id: r.personId, name: r.personName, isVoice: r.isVoice === 1 });
const personKey = (p: { id: number; isVoice: boolean }) => `${p.id}:${p.isVoice}`;

/** Everything the Character page shows, or null for an unknown id. */
export function loadCharacterPage(db: Db, id: number): CharacterPage | null {
  const c = db
    .prepare(
      `SELECT c.CharacterID AS id, c.CharacterName AS name, c.RealName AS realName,
              s.SpeciesID AS speciesId, s.SpeciesName AS speciesName, c.Description AS description,
              EXISTS (SELECT 1 FROM Hero h WHERE h.CharacterID = c.CharacterID) AS isHero
       FROM Character c LEFT JOIN Species s ON s.SpeciesID = c.SpeciesID
       WHERE c.CharacterID = ?`,
    )
    .get(id) as CharacterRow | undefined;
  if (!c) return null;

  const teams = db
    .prepare(
      `SELECT t.TeamID AS id, t.TeamName AS name
       FROM CharacterTeam ct JOIN Team t ON t.TeamID = ct.TeamID
       WHERE ct.CharacterID = ? ORDER BY t.TeamName`,
    )
    .all(id) as { id: number; name: string }[];

  const movieRows = db
    .prepare(
      `SELECT m.MovieID AS movieId, m.Title AS movieTitle, m.ReleaseDate AS releaseDate,
              p.PersonID AS personId, p.PersonName AS personName, r.IsVoice AS isVoice
       FROM Role r JOIN Movie m ON m.MovieID = r.MovieID JOIN Person p ON p.PersonID = r.PersonID
       WHERE r.CharacterID = ? ORDER BY m.ReleaseDate, m.Title, p.PersonName`,
    )
    .all(id) as (MovieRow & PersonCols)[];

  const seriesRows = db
    .prepare(
      `SELECT ${SERIES_COLUMNS}, ${NO_EPISODE_COLUMNS},
              p.PersonID AS personId, p.PersonName AS personName, r.IsVoice AS isVoice
       FROM SeriesRole r JOIN Series s ON s.SeriesID = r.SeriesID JOIN Person p ON p.PersonID = r.PersonID
       WHERE r.CharacterID = ?
       UNION ALL
       SELECT ${SERIES_COLUMNS}, ${EPISODE_COLUMNS},
              p.PersonID, p.PersonName, r.IsVoice
       FROM EpisodeRole r JOIN Episode e ON e.EpisodeID = r.EpisodeID JOIN Series s ON s.SeriesID = e.SeriesID
            JOIN Person p ON p.PersonID = r.PersonID
       WHERE r.CharacterID = ?
       ${SERIES_ORDER}`,
    )
    .all(id, id) as (SeriesRow & PersonCols)[];

  const deaths = (
    db
      .prepare(
        `SELECT m.MovieID AS movieId, m.Title AS movieTitle, dm.MannerName AS manner, d.Cause AS cause,
                k.CharacterID AS killerId, k.CharacterName AS killerName
         FROM Death d JOIN Movie m ON m.MovieID = d.MovieID
              LEFT JOIN DeathManner dm ON dm.DeathMannerID = d.DeathMannerID
              LEFT JOIN Character k ON k.CharacterID = d.KilledByCharacterID
         WHERE d.CharacterID = ? ORDER BY m.ReleaseDate`,
      )
      .all(id) as {
      movieId: number;
      movieTitle: string;
      manner: string | null;
      cause: string | null;
      killerId: number | null;
      killerName: string | null;
    }[]
  ).map((d) => ({
    movie: { id: d.movieId, name: d.movieTitle },
    manner: d.manner,
    cause: d.cause,
    killedBy: d.killerId != null && d.killerName != null ? { id: d.killerId, name: d.killerName } : null,
  }));

  const resurrections = (
    db
      .prepare(
        `SELECT m.MovieID AS id, m.Title AS name
         FROM Resurrection r JOIN Movie m ON m.MovieID = r.MovieID
         WHERE r.CharacterID = ? ORDER BY m.ReleaseDate`,
      )
      .all(id) as { id: number; name: string }[]
  ).map((movie) => ({ movie }));

  return {
    id: c.id,
    name: c.name,
    realName: c.realName,
    species: c.speciesId != null && c.speciesName != null ? { id: c.speciesId, name: c.speciesName } : null,
    description: c.description,
    isHero: c.isHero === 1,
    teams,
    image: null,
    appearances: {
      movies: groupMovies(movieRows, person, personKey).map(({ members, ...g }) => ({ ...g, people: members })),
      series: rollUpSeries(seriesRows, person, personKey).map(({ members, ...g }) => ({ ...g, people: members })),
    },
    deaths,
    resurrections,
  };
}

/** `GET /api/characters/:id`: the Character page. */
export const characterRoutes: FastifyPluginAsyncTypebox<{ db: Db }> = async (app, { db }) => {
  app.get(
    '/api/characters/:id',
    { schema: { params: IdParams, response: { 200: CharacterPage, 404: ErrorResponse } } },
    async (req, reply) => {
      const page = loadCharacterPage(db, req.params.id);
      if (!page) return reply.code(404).send({ message: `No Character with id ${req.params.id}` });
      return page;
    },
  );
};
