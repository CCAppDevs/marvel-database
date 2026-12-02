import Database from 'better-sqlite3';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { DEFAULT_DB_PATH } from '../src/db';
import { compareDatabases, dumpDatabase, loadDump, sqlLiteral, tableOrder, writeDump } from '../src/dump';

describe('marvel.sql dump', () => {
  const db = new Database(DEFAULT_DB_PATH, { readonly: true, fileMustExist: true });
  const text = dumpDatabase(db);
  const rebuilt = loadDump(text);
  afterAll(() => {
    rebuilt.close();
    db.close();
  });

  const count = (d: Database.Database, t: string) =>
    (d.prepare(`SELECT COUNT(*) AS n FROM "${t}"`).get() as { n: number }).n;

  it('rebuilds a database with the same tables and row counts', () => {
    const tables = tableOrder(db);
    expect(tableOrder(rebuilt)).toEqual(tables);
    for (const t of tables) expect(count(rebuilt, t), t).toBe(count(db, t));
  });

  it('rebuilds the same schema and rows, with no foreign key violations', () => {
    expect(compareDatabases(db, rebuilt)).toEqual([]);
  });

  it('is deterministic: a second dump, and a dump of the rebuild, are identical', () => {
    expect(dumpDatabase(db)).toBe(text);
    expect(dumpDatabase(rebuilt)).toBe(text);
    expect(text).not.toContain('\r');
  });

  it('writes the file atomically, leaving no temp file behind', () => {
    const dir = mkdtempSync(join(tmpdir(), 'marvel-dump-'));
    try {
      const path = join(dir, 'marvel.sql');
      writeDump(db, path);
      writeDump(db, path);
      expect(readFileSync(path, 'utf8')).toBe(text);
      expect(readdirSync(dir)).toEqual(['marvel.sql']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('formats literals so they round-trip with their storage class', () => {
    expect(sqlLiteral(null)).toBe('NULL');
    expect(sqlLiteral(42n)).toBe('42');
    expect(sqlLiteral(7)).toBe('7.0');
    expect(sqlLiteral(0.1)).toBe('0.1');
    expect(sqlLiteral("Shang-Chi's")).toBe("'Shang-Chi''s'");
    expect(sqlLiteral(Buffer.from([0xab, 0x01]))).toBe("X'AB01'");
  });

  it('reports differences', () => {
    const changed = loadDump(text);
    changed.prepare('DELETE FROM Hero WHERE CharacterID = (SELECT MIN(CharacterID) FROM Hero)').run();
    expect(compareDatabases(db, changed)[0]).toMatch(/^Hero: /);
    changed.close();
  });
});
