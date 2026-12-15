import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const schema = `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    handle TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    google_id TEXT UNIQUE,
    created_at INTEGER NOT NULL,
    admin INTEGER NOT NULL DEFAULT 0,
    suspended INTEGER NOT NULL DEFAULT 0,
    CHECK ((password_hash IS NULL) <> (google_id IS NULL))
  ) STRICT;

  CREATE TABLE sessions (
    digest TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX sessions_by_user ON sessions(user_id);
  CREATE INDEX expiry ON sessions(expires_at);

  CREATE TABLE limits (
    digest TEXT PRIMARY KEY,
    until INTEGER NOT NULL,
    hits INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX limit_expiry ON limits(until);

  CREATE TABLE wishes (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    draft_key TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    stage TEXT NOT NULL DEFAULT 'open' CHECK (stage IN ('open','process','done')),
    completed_at INTEGER,
    live_at INTEGER,
    hidden INTEGER NOT NULL DEFAULT 0,
    UNIQUE (user_id, draft_key)
  ) STRICT;
  CREATE INDEX vault ON wishes(user_id, created_at DESC, id DESC);
  CREATE INDEX feed ON wishes(live_at DESC, id DESC) WHERE live_at IS NOT NULL;

  CREATE TABLE likes (
    wish_id INTEGER NOT NULL REFERENCES wishes ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    PRIMARY KEY (wish_id, user_id)
  ) STRICT;

  CREATE TABLE comments (
    id INTEGER PRIMARY KEY,
    wish_id INTEGER NOT NULL REFERENCES wishes ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE INDEX thread ON comments(wish_id, id DESC);

  -- All readers use the same visibility rules, including the admin counters.
  CREATE VIEW visible_wishes AS
    SELECT w.* FROM wishes w JOIN users u ON u.id = w.user_id
    WHERE w.live_at IS NOT NULL AND w.hidden = 0 AND u.suspended = 0;

  CREATE VIEW visible_comments AS
    SELECT c.*, u.handle FROM comments c JOIN users u ON u.id = c.user_id
    JOIN visible_wishes w ON w.id = c.wish_id
    WHERE c.hidden = 0 AND u.suspended = 0;
`;

let connection: DatabaseSync | undefined;

// Open lazily so a production build never creates a database or requires a writable volume.
export function database(): DatabaseSync {
  if (connection) return connection;
  const path = resolve(
    /* turbopackIgnore: true */ process.env.DATABASE_PATH ||
      "data/wishes.sqlite",
  );
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  closeSync(openSync(/* turbopackIgnore: true */ path, "a", 0o600));
  const db = new DatabaseSync(path);
  try {
    db.exec(
      "PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;",
    );
    db.exec("BEGIN IMMEDIATE");
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (version === 0) {
      db.exec(schema);
      db.exec("PRAGMA user_version = 1");
    } else if (version !== 1) {
      throw new Error("Unsupported database schema version");
    }
    db.exec("COMMIT");
    connection = db;
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

// Operations in a transaction must stay synchronous on this shared connection.
export function transaction<T>(operation: () => T): T {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function one<T>(sql: string, ...params: SQLInputValue[]): T | undefined {
  return database()
    .prepare(sql)
    .get(...params) as T | undefined;
}

export function rows<T>(sql: string, ...params: SQLInputValue[]): T[] {
  return database()
    .prepare(sql)
    .all(...params) as T[];
}
