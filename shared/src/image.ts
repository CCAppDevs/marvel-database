import { Type, type Static } from 'typebox';
import { Nullable } from './common';

/**
 * The Image shown for a record (poster, still or portrait), or null when it has none
 * and the site draws a placeholder. Every record in a page response carries one.
 */
export const Image = Nullable(
  Type.Object({
    url: Type.String(),
    credit: Nullable(Type.String()),
  }),
);
export type Image = Static<typeof Image>;
