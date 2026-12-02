import Fastify from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { HealthResponse } from '@marvel/shared';
import type { Db } from './db';

export function buildApp(db: Db, opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? false }).withTypeProvider<TypeBoxTypeProvider>();

  app.addHook('onClose', async () => {
    db.close();
  });

  app.get('/api/health', { schema: { response: { 200: HealthResponse } } }, async () => {
    const count = (table: 'Person' | 'Movie') =>
      (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    return { ok: true, counts: { people: count('Person'), movies: count('Movie') } };
  });

  return app;
}
