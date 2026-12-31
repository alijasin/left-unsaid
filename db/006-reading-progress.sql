CREATE TABLE IF NOT EXISTS reader_progress (
 user_id TEXT NOT NULL,
 play_slug TEXT NOT NULL,
 scene TEXT NOT NULL,
 block_index INTEGER NOT NULL CHECK (block_index >= 0),
 text_offset INTEGER NOT NULL CHECK (text_offset >= 0),
 furthest INTEGER NOT NULL DEFAULT 0 CHECK (furthest >= 0),
 completed BOOLEAN NOT NULL DEFAULT FALSE,
 revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
 last_read_at TIMESTAMPTZ,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id,play_slug,scene)
);
CREATE INDEX IF NOT EXISTS reader_progress_owner_idx ON reader_progress(user_id,last_read_at);
