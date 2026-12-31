CREATE TABLE IF NOT EXISTS community_annotations (
  id TEXT PRIMARY KEY,
  scene TEXT NOT NULL,
  block_index INTEGER NOT NULL CHECK (block_index >= 0),
  start_offset INTEGER NOT NULL CHECK (start_offset >= 0),
  end_offset INTEGER NOT NULL CHECK (end_offset > start_offset),
  quote TEXT NOT NULL CHECK (char_length(quote) BETWEEN 1 AND 1200),
  body TEXT NOT NULL CONSTRAINT community_annotations_body_check CHECK (char_length(body) BETWEEN 10 AND 3000),
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible','hidden','deleted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS community_scene_idx ON community_annotations(scene, status, block_index);
CREATE TABLE IF NOT EXISTS community_votes (
  annotation_id TEXT NOT NULL REFERENCES community_annotations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  value SMALLINT NOT NULL CHECK (value IN (-1,1)),
  PRIMARY KEY (annotation_id, user_id)
);
CREATE TABLE IF NOT EXISTS community_reports (
  annotation_id TEXT NOT NULL REFERENCES community_annotations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam','abuse','incorrect','other')),
  details TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  PRIMARY KEY (annotation_id, user_id)
);
CREATE INDEX IF NOT EXISTS community_reports_state_idx ON community_reports(state, created_at);
CREATE TABLE IF NOT EXISTS community_rate_limits (
  user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (user_id, action)
);
