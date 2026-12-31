-- Existing rows remain Merchant of Venice rows; no source offsets or IDs are changed.
ALTER TABLE community_annotations ADD COLUMN IF NOT EXISTS play_slug TEXT NOT NULL DEFAULT 'the-merchant-of-venice';
CREATE INDEX IF NOT EXISTS community_play_scene_idx ON community_annotations(play_slug,scene,status,block_index);
ALTER TABLE reader_bookmarks ADD COLUMN IF NOT EXISTS play_slug TEXT NOT NULL DEFAULT 'the-merchant-of-venice';
CREATE UNIQUE INDEX IF NOT EXISTS reader_bookmarks_play_key ON reader_bookmarks(user_id,play_slug,scene,block_index,start_offset,end_offset);
ALTER TABLE reader_bookmarks DROP CONSTRAINT IF EXISTS reader_bookmarks_pkey;
