import { Database } from 'bun:sqlite';
import { join } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';

const dbDir = join(import.meta.dir, '..', 'database');

if (!existsSync(dbDir)) {
  mkdirSync(dbDir, { recursive: true });
}

const dbs = new Map();

export function getDb(name) {
  if (dbs.has(name)) return dbs.get(name);

  const db = new Database(join(dbDir, `${name}.db`));
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  dbs.set(name, db);
  return db;
}

export function closeAll() {
  for (const [name, db] of dbs) {
    db.close();
  }
  dbs.clear();
}

export function initDefaultTables(name, tables) {
  const db = getDb(name);
  for (const sql of tables) {
    db.run(sql);
  }
  return db;
}

export default { getDb, closeAll, initDefaultTables };
