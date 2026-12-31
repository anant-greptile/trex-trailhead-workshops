import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export const databasePath = process.env.DEMO_DB ?? new URL('./demo.sqlite', import.meta.url);

function connect() {
  const db = new DatabaseSync(databasePath);
  db.exec('PRAGMA busy_timeout = 3000');
  return db;
}

export function prepareDatabase(app, fixtures) {
  const db = connect();
  try {
    db.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS fixtures (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        app TEXT NOT NULL,
        version INTEGER NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        revision INTEGER NOT NULL,
        data TEXT NOT NULL
      );
    `);
    db.prepare(`
      INSERT INTO fixtures VALUES (1, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET app = excluded.app, version = excluded.version, data = excluded.data
    `).run(app.slug, app.fixtureVersion, JSON.stringify(fixtures));
    db.exec('COMMIT');
  } finally {
    db.close();
  }
}

export function openDatabase(app) {
  if (!existsSync(databasePath)) throw new Error('The prepared demo database is missing.');
  const db = connect();
  try {
    const row = db.prepare('SELECT app, version, data FROM fixtures WHERE id = 1').get();
    if (row?.app !== app.slug || row.version !== app.fixtureVersion) {
      throw new Error('The database does not contain this app’s current fixtures.');
    }

    const fixtures = JSON.parse(row.data);
    const find = db.prepare('SELECT revision, data FROM sessions WHERE id = ?');
    const insert = db.prepare('INSERT OR IGNORE INTO sessions VALUES (?, 1, ?)');
    const update = db.prepare('UPDATE sessions SET data = ?, revision = revision + 1 WHERE id = ? AND revision = ?');

    return {
      fixtures,
      load(id) {
        const saved = find.get(id);
        return saved
          ? { revision: saved.revision, state: JSON.parse(saved.data) }
          : { revision: 0, state: structuredClone(fixtures.initial) };
      },
      save(id, session) {
        const data = JSON.stringify(session.state);
        const outcome = session.revision
          ? update.run(data, id, session.revision)
          : insert.run(id, data);
        return outcome.changes === 1;
      },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
