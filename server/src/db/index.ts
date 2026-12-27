import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLegacyMigrations, runMigrations } from './migrations.js';
import { schema } from './schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const dbPath = process.env.DB_PATH ?? path.join(__dirname, '../../data/app.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db: Database.Database = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Migrate legacy databases before applying the current schema. The old users
// table cannot accept the new date-of-birth index until it has been rebuilt.
runLegacyMigrations(db);
db.exec(schema);
runMigrations(db);

export default db;