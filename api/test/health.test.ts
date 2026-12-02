import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { openDb } from '../src/db';

describe('GET /api/health', () => {
  const app = buildApp(openDb());
  afterAll(() => app.close());

  it('reports ok with row counts from marvel.db', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.counts.people).toBeGreaterThan(0);
    expect(body.counts.movies).toBeGreaterThan(0);
  });

  it('turns on foreign key enforcement', () => {
    const db = openDb();
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
    db.close();
  });
});
