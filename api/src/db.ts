import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';

/** marvel.db at the repo root, resolved from this file rather than the cwd. */
export const DEFAULT_DB_PATH = fileURLToPath(new URL('../../marvel.db', import.meta.url));

export type Db = Database.Database;

export function openDb(path: string = DEFAULT_DB_PATH): Db {
  const db = new Database(path, { fileMustExist: true });
  db.pragma('foreign_keys = ON');
  return db;
}
