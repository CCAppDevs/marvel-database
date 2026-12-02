import { afterAll, describe, expect, it } from 'vitest';
import { Value } from 'typebox/value';
import { CharacterPage } from '@marvel/shared';
import { buildApp } from '../src/app';
import { openDb } from '../src/db';

describe('GET /api/characters/:id', () => {
  const app = buildApp(openDb());
  afterAll(() => app.close());

  it('returns the Character page for Iron Man', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/characters/1' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as CharacterPage;
    expect(Value.Check(CharacterPage, body)).toBe(true);
    expect(body.name).toBe('Iron Man');
    expect(body.realName).toBe('Anthony Edward Stark');
    expect(body.isHero).toBe(true);
    expect(body.image).toBeNull();
    expect(body.appearances.movies[0]!.people).toContainEqual({ id: 1, name: 'Robert Downey Jr.', isVoice: false });
    expect(body.deaths.length).toBeGreaterThan(0);
  });

  it('rolls Episode appearances up into one entry per Series', async () => {
    const body = (await app.inject({ method: 'GET', url: '/api/characters/1' })).json() as CharacterPage;
    const ids = body.appearances.series.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of body.appearances.series) {
      expect(s.onlyEpisode == null || s.episodeCount === 1).toBe(true);
    }
  });

  it('answers 404 for an unknown id', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/characters/999999' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: 'No Character with id 999999' });
  });
});
