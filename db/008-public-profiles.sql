-- Public links use random IDs, never a Clerk ID or a derivation of one.
CREATE TABLE IF NOT EXISTS public_reader_profiles (
  user_id TEXT PRIMARY KEY,
  public_id UUID NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS community_author_public_idx
  ON community_annotations(author_id,status,created_at DESC);
