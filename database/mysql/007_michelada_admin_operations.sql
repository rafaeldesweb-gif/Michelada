CREATE TABLE IF NOT EXISTS admin_operations (
  id CHAR(36) PRIMARY KEY,
  admin_user_id CHAR(36) NOT NULL,
  operation_type VARCHAR(32) NOT NULL,
  user_id CHAR(36) NULL,
  business_id CHAR(36) NULL,
  plan_id VARCHAR(40) NULL,
  quantity INT UNSIGNED NULL,
  metadata_json JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_operations_admin FOREIGN KEY (admin_user_id) REFERENCES users(id),
  CONSTRAINT fk_admin_operations_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_admin_operations_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE SET NULL,
  INDEX idx_admin_operations_created (created_at),
  INDEX idx_admin_operations_type (operation_type, created_at)
) ENGINE=InnoDB;
