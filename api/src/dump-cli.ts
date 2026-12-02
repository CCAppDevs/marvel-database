/**
 * npm run db:dump    writes marvel.sql from marvel.db
 * npm run db:verify  rebuilds a scratch in-memory db from marvel.sql and compares it with marvel.db
 */
import Database from 'better-sqlite3';
import { readFileSync, statSync } from 'node:fs';
import { DEFAULT_DB_PATH } from './db';
import { compareDatabases, DEFAULT_SQL_PATH, loadDump, writeDump } from './dump';

const command = process.argv[2];
const db = new Database(DEFAULT_DB_PATH, { readonly: true, fileMustExist: true });

try {
  if (command === 'dump') {
    writeDump(db, DEFAULT_SQL_PATH);
    console.log(`wrote ${DEFAULT_SQL_PATH} (${statSync(DEFAULT_SQL_PATH).size} bytes)`);
  } else if (command === 'verify') {
    let scratch;
    try {
      scratch = loadDump(readFileSync(DEFAULT_SQL_PATH, 'utf8'));
    } catch (err) {
      console.error(`VERIFY FAILED: could not load ${DEFAULT_SQL_PATH}: ${(err as Error).message}`);
      process.exit(1);
    }
    const diffs = compareDatabases(db, scratch);
    scratch.close();
    if (diffs.length) {
      console.error(`VERIFY FAILED: marvel.sql does not rebuild marvel.db. First differences:`);
      for (const d of diffs) console.error(`- ${d}`);
      console.error('Run `npm run db:dump` to regenerate marvel.sql from marvel.db.');
      process.exitCode = 1;
    } else {
      console.log('verified: a rebuild from marvel.sql matches marvel.db (schema, every row, foreign keys)');
    }
  } else {
    console.error('usage: dump-cli.ts dump|verify');
    process.exitCode = 2;
  }
} finally {
  db.close();
}
