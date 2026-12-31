ALTER TABLE community_annotations ADD COLUMN IF NOT EXISTS gif JSONB;
ALTER TABLE community_annotations DROP CONSTRAINT IF EXISTS community_annotations_body_check;
ALTER TABLE community_annotations ADD CONSTRAINT community_annotations_content_check CHECK (
  char_length(body) <= 3000 AND (gif IS NOT NULL OR char_length(body) >= 10)
);
