-- Βιβλιοθήκη: shared files of the team (logos, outros, photos, videos, sounds).
-- The files are in the R2 bucket "espresso-library" (binding LIBRARY): f/<id> the file, t/<id> a small preview picture.
-- This table (in the D1 database espresso-notes, binding NOTES) keeps what the page lists and searches.
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,            -- logo | outro | photo | video | audio | other
  mime TEXT NOT NULL DEFAULT '',
  size INTEGER NOT NULL DEFAULT 0,
  width INTEGER, height INTEGER, duration REAL,
  has_thumb INTEGER NOT NULL DEFAULT 0,
  uploaded_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS assets_order ON assets (created_at DESC);
