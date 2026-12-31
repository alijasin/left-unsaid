CREATE TABLE IF NOT EXISTS reader_bookmarks (
  user_id TEXT NOT NULL,
  scene TEXT NOT NULL,
  block_index INTEGER NOT NULL CHECK (block_index >= 0),
  start_offset INTEGER NOT NULL CHECK (start_offset >= 0),
  end_offset INTEGER NOT NULL CHECK (end_offset > start_offset),
  quote TEXT NOT NULL CHECK (char_length(quote) BETWEEN 1 AND 1200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, scene, block_index, start_offset, end_offset)
);
CREATE INDEX IF NOT EXISTS reader_bookmarks_owner_idx ON reader_bookmarks(user_id, created_at);
