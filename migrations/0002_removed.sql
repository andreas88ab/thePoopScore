-- Removed entries are marked, not deleted, so that every phone learns about it.
ALTER TABLE entries ADD COLUMN removed INTEGER NOT NULL DEFAULT 0;
