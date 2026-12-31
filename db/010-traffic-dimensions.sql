ALTER TABLE site_activity ADD COLUMN IF NOT EXISTS traffic_source TEXT;
ALTER TABLE site_activity ADD COLUMN IF NOT EXISTS device_type TEXT;
