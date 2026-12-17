-- Σημειώσεις: notes of the Studio (D1 database espresso-notes). Each note belongs to one user (owner = the login's user id) and only that user sees it.
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0,
  color TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS notes_owner ON notes (owner, pinned DESC, updated_at DESC);
-- (added 2026-12-17 on the live database with: ALTER TABLE notes ADD COLUMN owner TEXT NOT NULL DEFAULT ''; DROP INDEX notes_order;)
