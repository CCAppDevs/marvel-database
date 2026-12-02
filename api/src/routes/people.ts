import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { ErrorResponse, IdParams, PersonPage } from '@marvel/shared';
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

interface PersonRow {
  id: number;
  name: string;
  birthName: string | null;
  birthDate: string | null;
  deathDate: string | null;
  birthYear: number | null;
  deathYear: number | null;
  birthPlace: string | null;
  imdbId: string | null;
}
interface CharacterCols {
  characterId: number;
  characterName: string;
  isVoice: number | null;
}
interface RoleCols {
  role: string;
}

const character = (r: CharacterCols) => ({ id: r.characterId, name: r.characterName, isVoice: r.isVoice === 1 });
const characterKey = (c: { id: number; isVoice: boolean }) => `${c.id}:${c.isVoice}`;

/** Everything the Person page shows, or null for an unknown id. */
export function loadPersonPage(db: Db, id: number): PersonPage | null {
  const p = db
    .prepare(
      `SELECT PersonID AS id, PersonName AS name, BirthName AS birthName, BirthDate AS birthDate,
              DeathDate AS deathDate, BirthYear AS birthYear, DeathYear AS deathYear,
              BirthPlace AS birthPlace, IMDbID AS imdbId
       FROM Person WHERE PersonID = ?`,
    )
    .get(id) as PersonRow | undefined;
  if (!p) return null;

  const professions = db
    .prepare(
      `SELECT pr.ProfessionID AS id, pr.ProfessionName AS name
       FROM PersonProfession pp JOIN Profession pr ON pr.ProfessionID = pp.ProfessionID
       WHERE pp.PersonID = ? ORDER BY pr.ProfessionName`,
    )
    .all(id) as { id: number; name: string }[];

  const castMovieRows = db
    .prepare(
      `SELECT m.MovieID AS movieId, m.Title AS movieTitle, m.ReleaseDate AS releaseDate,
              c.CharacterID AS characterId, c.CharacterName AS characterName, r.IsVoice AS isVoice
       FROM Role r JOIN Movie m ON m.MovieID = r.MovieID JOIN Character c ON c.CharacterID = r.CharacterID
       WHERE r.PersonID = ? ORDER BY m.ReleaseDate, m.Title, c.CharacterName`,
    )
    .all(id) as (MovieRow & CharacterCols)[];

  const castSeriesRows = db
    .prepare(
      `SELECT ${SERIES_COLUMNS}, ${NO_EPISODE_COLUMNS},
              c.CharacterID AS characterId, c.CharacterName AS characterName, r.IsVoice AS isVoice
       FROM SeriesRole r JOIN Series s ON s.SeriesID = r.SeriesID JOIN Character c ON c.CharacterID = r.CharacterID
       WHERE r.PersonID = ?
       UNION ALL
       SELECT ${SERIES_COLUMNS}, ${EPISODE_COLUMNS},
              c.CharacterID, c.CharacterName, r.IsVoice
       FROM EpisodeRole r JOIN Episode e ON e.EpisodeID = r.EpisodeID JOIN Series s ON s.SeriesID = e.SeriesID
            JOIN Character c ON c.CharacterID = r.CharacterID
       WHERE r.PersonID = ?
       ${SERIES_ORDER}`,
    )
    .all(id, id) as (SeriesRow & CharacterCols)[];

  const crewMovieRows = db
    .prepare(
      `SELECT m.MovieID AS movieId, m.Title AS movieTitle, m.ReleaseDate AS releaseDate, cr.CrewRoleName AS role
       FROM MovieCrew x JOIN Movie m ON m.MovieID = x.MovieID JOIN CrewRole cr ON cr.CrewRoleID = x.CrewRoleID
       WHERE x.PersonID = ? ORDER BY m.ReleaseDate, m.Title, cr.CrewRoleID`,
    )
    .all(id) as (MovieRow & RoleCols)[];

  const crewSeriesRows = db
    .prepare(
      `SELECT ${SERIES_COLUMNS}, ${NO_EPISODE_COLUMNS}, cr.CrewRoleName AS role
       FROM SeriesCrew x JOIN Series s ON s.SeriesID = x.SeriesID JOIN CrewRole cr ON cr.CrewRoleID = x.CrewRoleID
       WHERE x.PersonID = ?
       UNION ALL
       SELECT ${SERIES_COLUMNS}, ${EPISODE_COLUMNS}, cr.CrewRoleName
       FROM EpisodeCrew x JOIN Episode e ON e.EpisodeID = x.EpisodeID JOIN Series s ON s.SeriesID = e.SeriesID
            JOIN CrewRole cr ON cr.CrewRoleID = x.CrewRoleID
       WHERE x.PersonID = ?
       ${SERIES_ORDER}`,
    )
    .all(id, id) as (SeriesRow & RoleCols)[];

  const role = (r: RoleCols) => r.role;
  const same = (s: string) => s;

  return {
    ...p,
    professions,
    image: null,
    cast: {
      movies: groupMovies(castMovieRows, character, characterKey).map(({ members, ...g }) => ({ ...g, characters: members })),
      series: rollUpSeries(castSeriesRows, character, characterKey).map(({ members, ...g }) => ({ ...g, characters: members })),
    },
    crew: {
      movies: groupMovies(crewMovieRows, role, same).map(({ members, ...g }) => ({ ...g, roles: members })),
      series: rollUpSeries(crewSeriesRows, role, same).map(({ members, ...g }) => ({ ...g, roles: members })),
    },
  };
}

/** `GET /api/people/:id`: the Person page. */
export const peopleRoutes: FastifyPluginAsyncTypebox<{ db: Db }> = async (app, { db }) => {
  app.get(
    '/api/people/:id',
    { schema: { params: IdParams, response: { 200: PersonPage, 404: ErrorResponse } } },
    async (req, reply) => {
      const page = loadPersonPage(db, req.params.id);
      if (!page) return reply.code(404).send({ message: `No Person with id ${req.params.id}` });
      return page;
    },
  );
};
