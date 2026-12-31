ALTER TABLE community_annotations ADD COLUMN IF NOT EXISTS first_upvoted_at TIMESTAMPTZ;
ALTER TABLE community_reports ADD COLUMN IF NOT EXISTS reporter_name TEXT NOT NULL DEFAULT 'Reader';
-- Existing upvotes should protect the text readers have already endorsed.
UPDATE community_annotations SET first_upvoted_at=CURRENT_TIMESTAMP
WHERE first_upvoted_at IS NULL AND id IN (SELECT annotation_id FROM community_votes WHERE value=1);
