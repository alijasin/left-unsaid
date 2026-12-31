ALTER TABLE community_annotations ADD COLUMN IF NOT EXISTS source_note_id TEXT;
CREATE INDEX IF NOT EXISTS community_editorial_source_idx ON community_annotations(play_slug,scene,source_note_id) WHERE source_note_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS editorial_seed_versions (version TEXT PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP);
