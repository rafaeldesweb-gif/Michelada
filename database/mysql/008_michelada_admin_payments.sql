CREATE TABLE IF NOT EXISTS admin_payments (
  id CHAR(36) PRIMARY KEY,
  operation_id CHAR(36) NOT NULL UNIQUE,
  admin_user_id CHAR(36) NOT NULL,
  sale_type VARCHAR(32) NOT NULL,
  business_id CHAR(36) NULL,
  plan_id VARCHAR(40) NULL,
  payment_method ENUM('CASH', 'CARD', 'TRANSFER') NOT NULL,
  amount_cents INT UNSIGNED NOT NULL,
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_payments_operation FOREIGN KEY (operation_id) REFERENCES admin_operations(id),
  CONSTRAINT fk_admin_payments_admin FOREIGN KEY (admin_user_id) REFERENCES users(id),
  CONSTRAINT fk_admin_payments_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE SET NULL,
  INDEX idx_admin_payments_paid_at (paid_at),
  INDEX idx_admin_payments_sale_type (sale_type, paid_at),
  INDEX idx_admin_payments_method (payment_method, paid_at)
) ENGINE=InnoDB;
