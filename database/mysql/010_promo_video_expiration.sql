ALTER TABLE admin_operations
  ADD COLUMN expires_at DATETIME NULL AFTER metadata_json;

CREATE INDEX idx_admin_operations_expires_at ON admin_operations (expires_at);
