import { Type, type Static } from 'typebox';

/** Response of `GET /api/health`: proves the API can read marvel.db. */
export const HealthResponse = Type.Object({
  ok: Type.Boolean(),
  counts: Type.Object({
    people: Type.Integer({ minimum: 0 }),
    movies: Type.Integer({ minimum: 0 }),
  }),
});

export type HealthResponse = Static<typeof HealthResponse>;
