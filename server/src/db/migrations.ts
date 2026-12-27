import type Database from 'better-sqlite3';

const migrationTable = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    id         TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`;

type Migration = {
  id: string;
  up: (db: Database.Database) => void;
};

const ageToDateOfBirth: Migration = {
  id: '001_age_to_date_of_birth',
  up(db) {
    const columns = db
      .prepare('PRAGMA table_info(users)')
      .all() as Array<{ name: string }>;
    const columnNames = new Set(columns.map(column => column.name));

    if (!columnNames.has('age') || columnNames.has('date_of_birth')) {
      return;
    }

    db.pragma('foreign_keys = OFF');
    try {
      db.transaction(() => {
        db.exec(`
          CREATE TABLE users_new (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            avatar        TEXT    NOT NULL,
            first_name    TEXT    NOT NULL COLLATE NOCASE,
            last_name     TEXT    NOT NULL COLLATE NOCASE,
            date_of_birth TEXT    NOT NULL CHECK (
              date_of_birth GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
              AND date(date_of_birth) = date_of_birth
            ),
            nationality   TEXT    NOT NULL COLLATE NOCASE
          );

          INSERT INTO users_new (
            id, avatar, first_name, last_name, date_of_birth, nationality
          )
          SELECT
            id,
            avatar,
            first_name,
            last_name,
            date('now', '-' || age || ' years'),
            nationality
          FROM users;

          DROP TABLE users;
          ALTER TABLE users_new RENAME TO users;
        `);
      })();
    } finally {
      db.pragma('foreign_keys = ON');
    }
  },
};

const migrations: Migration[] = [ageToDateOfBirth];

function applyMigration(db: Database.Database, migration: Migration) {
  const applied = db
    .prepare('SELECT 1 FROM schema_migrations WHERE id = ?')
    .get(migration.id);

  if (applied) {
    return;
  }

  migration.up(db);
  db.prepare('INSERT INTO schema_migrations (id) VALUES (?)').run(migration.id);
}

export function runMigrations(db: Database.Database) {
  db.exec(migrationTable);

  for (const migration of migrations) {
    applyMigration(db, migration);
  }
}

export function runLegacyMigrations(db: Database.Database) {
  db.exec(migrationTable);
  applyMigration(db, ageToDateOfBirth);
}
