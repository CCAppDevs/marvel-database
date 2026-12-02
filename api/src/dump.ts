import Database from 'better-sqlite3';
import { renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Db } from './db';

/**
 * marvel.sql: a deterministic full dump of marvel.db (ADR 0001). marvel.db is the source of truth;
 * marvel.sql is regenerated from it so the data stays reviewable and diffable in git.
 *
 * Layout: header, `PRAGMA foreign_keys=OFF; BEGIN;`, every CREATE TABLE exactly as SQLite stores it
 * (parents before children, ties by name), the explicit CREATE INDEX statements, one INSERT per row
 * (tables in the same order, rows ordered by primary key), `COMMIT;`. Rows must be ordered by key:
 * the composite-key tables' storage order is not stable.
 */

/** marvel.sql at the repo root, resolved from this file rather than the cwd. */
export const DEFAULT_SQL_PATH = fileURLToPath(new URL('../../marvel.sql', import.meta.url));

const HEADER = [
  '-- marvel.sql: full dump of marvel.db (schema, then every row ordered by primary key).',
  '-- Generated from marvel.db by api/src/dump.ts. Do not edit by hand: marvel.db is the source of truth',
  '-- (docs/adr/0001-database-is-source-of-truth.md). Regenerate with `npm run db:dump`; check with `npm run db:verify`.',
  '-- Rebuild a database from it with: sqlite3 new.db < marvel.sql',
  '-- IMDb-derived data is for personal and non-commercial use: https://developer.imdb.com/non-commercial-datasets/',
];

const ident = (name: string) => `"${name.replaceAll('"', '""')}"`;

/** Tables, parents before children (depth-first over foreign keys), ties broken by name. */
export function tableOrder(db: Db): string[] {
  const names = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .pluck()
    .all() as string[];
  const parents = new Map<string, string[]>();
  for (const t of names) {
    const fks = db.pragma(`foreign_key_list(${ident(t)})`) as { table: string }[];
    parents.set(t, [...new Set(fks.map((f) => f.table).filter((p) => p !== t && names.includes(p)))].sort());
  }
  const order: string[] = [];
  const seen = new Set<string>();
  const visit = (t: string) => {
    if (seen.has(t)) return;
    seen.add(t);
    for (const p of parents.get(t) ?? []) visit(p);
    order.push(t);
  };
  names.forEach(visit);
  return order;
}

function columns(db: Db, table: string): string[] {
  return (db.pragma(`table_info(${ident(table)})`) as { name: string }[]).map((c) => c.name);
}

/** Primary key columns in key order; rowid for a table without one. */
function primaryKey(db: Db, table: string): string[] {
  const cols = (db.pragma(`table_info(${ident(table)})`) as { name: string; pk: number }[])
    .filter((c) => c.pk > 0)
    .sort((a, b) => a.pk - b.pk)
    .map((c) => c.name);
  return cols.length ? cols : ['rowid'];
}

/**
 * A SQL literal that round-trips the value and its storage class exactly. Integers arrive as BigInt
 * (safeIntegers), so a JS number is always a REAL: it is written as the shortest round-trip decimal and
 * always carries a '.' or exponent, so it can never be read back as an INTEGER.
 */
export function sqlLiteral(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`cannot dump non-finite REAL ${v}`);
    if (Object.is(v, -0)) return '-0.0';
    const s = String(v);
    return /[.e]/.test(s) ? s : `${s}.0`;
  }
  if (typeof v === 'string') return `'${v.replaceAll("'", "''")}'`;
  if (Buffer.isBuffer(v)) return `X'${v.toString('hex').toUpperCase()}'`;
  throw new Error(`cannot dump value of type ${typeof v}`);
}

/** Every row of `table` as SQL literals, ordered by primary key. */
export function tableRows(db: Db, table: string): { columns: string[]; rows: string[][] } {
  const cols = columns(db, table);
  const sql = `SELECT ${cols.map(ident).join(', ')} FROM ${ident(table)} ORDER BY ${primaryKey(db, table).map(ident).join(', ')}`;
  const rows = (db.prepare(sql).raw(true).safeIntegers(true).all() as unknown[][]).map((r) => r.map(sqlLiteral));
  return { columns: cols, rows };
}

/** The full dump of `db` as text (LF line endings). Same database in, same bytes out. */
export function dumpDatabase(db: Db): string {
  const read = db.transaction(() => {
    const order = tableOrder(db);
    const sqlOf = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").pluck();
    const indexes = db
      .prepare("SELECT sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL ORDER BY name")
      .pluck()
      .all() as string[];

    const out = [...HEADER, '', 'PRAGMA foreign_keys=OFF;', 'BEGIN;', ''];
    for (const t of order) out.push(`${sqlOf.get(t) as string};`);
    if (indexes.length) out.push('', ...indexes.map((s) => `${s};`));
    for (const t of order) {
      const { columns: cols, rows } = tableRows(db, t);
      out.push('', `-- ${t}: ${rows.length} rows`);
      const prefix = `INSERT INTO ${ident(t)} (${cols.map(ident).join(', ')}) VALUES (`;
      for (const r of rows) out.push(`${prefix}${r.join(', ')});`);
    }
    out.push('', 'COMMIT;', '');
    return out.join('\n');
  });
  return read();
}

/** Write the dump of `db` to `path` atomically (temp file, then rename over the old one). */
export function writeDump(db: Db, path: string = DEFAULT_SQL_PATH): void {
  const text = dumpDatabase(db);
  const tmp = `${path}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, text, 'utf8');
    renameSync(tmp, path);
  } catch (err) {
    rmSync(tmp, { force: true });
    throw err;
  }
}

/**
 * The API calls this after every successful write to marvel.db (once the transaction has committed),
 * so marvel.sql in the working tree always matches the database (ADR 0001).
 */
export function regenerateDump(db: Db, path: string = DEFAULT_SQL_PATH): void {
  writeDump(db, path);
}

/** Build a fresh in-memory database from dump text. */
export function loadDump(sql: string): Db {
  const db = new Database(':memory:');
  db.exec(sql);
  return db;
}

/**
 * Compare `actual` (e.g. rebuilt from marvel.sql) with `expected` (marvel.db): sqlite_master entries
 * by name, every table's rows in key order, and foreign_key_check on `actual`. Returns the differences
 * found, at most `limit`; an empty list means they match.
 */
export function compareDatabases(expected: Db, actual: Db, limit = 20): string[] {
  const diffs: string[] = [];
  const add = (msg: string) => diffs.length < limit && diffs.push(msg);

  type Entry = { type: string; name: string; tbl_name: string; sql: string | null };
  const schema = (db: Db) =>
    new Map(
      (db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master').all() as Entry[]).map((e) => [e.name, e]),
    );
  const a = schema(expected);
  const b = schema(actual);
  for (const name of [...new Set([...a.keys(), ...b.keys()])].sort()) {
    const x = a.get(name);
    const y = b.get(name);
    if (!x) add(`schema: unexpected ${y!.type} ${name}`);
    else if (!y) add(`schema: missing ${x.type} ${name}`);
    else if (x.type !== y.type || x.tbl_name !== y.tbl_name || x.sql !== y.sql)
      add(`schema: ${name} differs\n  expected: ${x.sql}\n  actual:   ${y.sql}`);
  }

  for (const t of tableOrder(expected)) {
    if (!b.has(t)) continue;
    const want = tableRows(expected, t);
    const got = tableRows(actual, t);
    if (want.columns.join() !== got.columns.join()) {
      add(`${t}: columns differ (${want.columns.join(', ')}) vs (${got.columns.join(', ')})`);
      continue;
    }
    if (want.rows.length !== got.rows.length) add(`${t}: ${want.rows.length} rows expected, ${got.rows.length} found`);
    const n = Math.min(want.rows.length, got.rows.length);
    for (let i = 0; i < n; i++) {
      const w = want.rows[i].join(', ');
      const g = got.rows[i].join(', ');
      if (w !== g) {
        add(`${t}: row ${i + 1} differs\n  expected: (${w})\n  actual:   (${g})`);
        break;
      }
    }
  }

  const fk = actual.pragma('foreign_key_check') as { table: string; rowid: number; parent: string }[];
  for (const v of fk) add(`foreign key: ${v.table} rowid ${v.rowid} has no parent in ${v.parent}`);
  return diffs;
}
