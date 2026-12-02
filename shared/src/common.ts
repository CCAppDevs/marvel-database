import { Type, type Static, type TSchema } from 'typebox';

/** `T | null`: a column or link that may be empty. */
export const Nullable = <T extends TSchema>(schema: T) => Type.Union([schema, Type.Null()]);

/** Route params of every `/api/{kind}/:id` read. */
export const IdParams = Type.Object({
  id: Type.Integer({ minimum: 1 }),
});
export type IdParams = Static<typeof IdParams>;

/** Body of a 4xx reply, such as an unknown id. */
export const ErrorResponse = Type.Object({
  message: Type.String(),
});
export type ErrorResponse = Static<typeof ErrorResponse>;

/** A named link to another record, such as a Team or the Character who killed this one. */
export const Ref = Type.Object({
  id: Type.Integer(),
  name: Type.String(),
});
export type Ref = Static<typeof Ref>;

/**
 * The single Episode behind a Series entry, set only when the credits cover
 * exactly one Episode, so the page can link straight to it.
 */
export const EpisodeRef = Type.Object({
  id: Type.Integer(),
  seasonNumber: Nullable(Type.Integer()),
  episodeNumber: Nullable(Type.Integer()),
  title: Nullable(Type.String()),
});
export type EpisodeRef = Static<typeof EpisodeRef>;
