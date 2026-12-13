ALTER TABLE business_subscriptions
  ADD COLUMN IF NOT EXISTS content_mode VARCHAR(10) NOT NULL DEFAULT 'PHOTOS' AFTER plan_id;

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS slogan VARCHAR(120) NULL AFTER title,
  ADD COLUMN IF NOT EXISTS banner_label VARCHAR(80) NULL AFTER slogan;

CREATE TABLE IF NOT EXISTS business_owners (
  business_id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL UNIQUE,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_business_owners_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  CONSTRAINT fk_business_owners_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_content_items (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  content_kind VARCHAR(10) NOT NULL,
  url VARCHAR(500) NULL,
  label VARCHAR(80) NULL,
  title VARCHAR(120) NOT NULL,
  body VARCHAR(250) NULL,
  price_text VARCHAR(80) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_business_content_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  INDEX idx_business_content_order (business_id, content_kind, sort_order)
) ENGINE=InnoDB;
