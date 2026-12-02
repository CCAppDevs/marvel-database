import { afterAll, describe, expect, it } from 'vitest';
import { Value } from 'typebox/value';
import { PersonPage } from '@marvel/shared';
import { buildApp } from '../src/app';
import { openDb } from '../src/db';

describe('GET /api/people/:id', () => {
  const app = buildApp(openDb());
  afterAll(() => app.close());

  it('returns the Person page for Robert Downey Jr.', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/people/1' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as PersonPage;
    expect(Value.Check(PersonPage, body)).toBe(true);
    expect(body.name).toBe('Robert Downey Jr.');
    expect(body.image).toBeNull();
    expect(body.cast.movies.length).toBeGreaterThan(5);
    const first = body.cast.movies[0]!;
    expect(first.title).toBe('Iron Man');
    expect(first.characters).toContainEqual({ id: 1, name: 'Iron Man', isVoice: false });
  });

  it('lists Jon Favreau under both cast and crew', async () => {
    const body = (await app.inject({ method: 'GET', url: '/api/people/37' })).json() as PersonPage;
    expect(body.cast.movies.length).toBeGreaterThan(0);
    expect(body.crew.movies.some((m) => m.roles.includes('Director'))).toBe(true);
  });

  it('rolls Episode credits up into one entry per Series', async () => {
    // Sarah Finn has the most credits: hundreds of Episode crew credits over a handful of Series.
    const body = (await app.inject({ method: 'GET', url: '/api/people/266' })).json() as PersonPage;
    const ids = body.crew.series.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(body.crew.series.length).toBeLessThan(30);
    const episodes = body.crew.series.reduce((n, s) => n + s.episodeCount, 0);
    expect(episodes).toBeGreaterThan(100);
  });

  it('answers 404 for an unknown id', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/people/999999' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: 'No Person with id 999999' });
  });

  it('answers 400 for an id that is not a number', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/people/abc' });
    expect(res.statusCode).toBe(400);
  });
});
