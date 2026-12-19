CREATE TABLE entries (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL, -- milliseconds since 1970
  type TEXT NOT NULL,
  emoji TEXT
) STRICT;
