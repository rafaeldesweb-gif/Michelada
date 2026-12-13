CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(220) NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'USER',
  accepted_legal_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_users_role CHECK (role IN ('USER', 'BUSINESS', 'ADMIN', 'SUPERADMIN'))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_sessions (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  device_id VARCHAR(160) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_user_active (user_id, revoked_at, expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS businesses (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(60) NOT NULL,
  detail VARCHAR(180) NOT NULL,
  color CHAR(7) NOT NULL,
  action VARCHAR(30) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stories (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  text VARCHAR(240) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_stories_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  INDEX idx_stories_expiry (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS internet_plans (
  id VARCHAR(40) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  price_usd_cents INT UNSIGNED NOT NULL,
  duration_hours INT UNSIGNED NULL,
  megabytes BIGINT UNSIGNED NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS access_codes (
  code VARCHAR(32) PRIMARY KEY,
  plan_id VARCHAR(40) NOT NULL,
  issued_by CHAR(36) NOT NULL,
  issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  used_by CHAR(36) NULL,
  CONSTRAINT fk_codes_plan FOREIGN KEY (plan_id) REFERENCES internet_plans(id),
  CONSTRAINT fk_codes_issuer FOREIGN KEY (issued_by) REFERENCES users(id),
  CONSTRAINT fk_codes_user FOREIGN KEY (used_by) REFERENCES users(id),
  INDEX idx_codes_status (used_at, expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS messages (
  id CHAR(36) PRIMARY KEY,
  sender_id CHAR(36) NOT NULL,
  recipient_id CHAR(36) NOT NULL,
  body VARCHAR(2000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_messages_recipient FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_messages_thread (sender_id, recipient_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_orders (
  id CHAR(36) PRIMARY KEY,
  provider VARCHAR(20) NOT NULL,
  provider_order_id VARCHAR(120) NOT NULL UNIQUE,
  user_id CHAR(36) NOT NULL,
  plan_id VARCHAR(40) NOT NULL,
  amount_usd_cents INT UNSIGNED NOT NULL,
  platform_fee_usd_cents INT UNSIGNED NOT NULL,
  merchant_id VARCHAR(80) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'CREATED',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_payments_plan FOREIGN KEY (plan_id) REFERENCES internet_plans(id)
) ENGINE=InnoDB;

INSERT IGNORE INTO internet_plans (id, name, price_usd_cents, duration_hours, megabytes, sort_order) VALUES
  ('day', 'Pase del día', 100, 24, 1024, 1),
  ('weekend', 'Fin de semana', 250, 72, 3072, 2),
  ('weekly', 'Semanal', 500, 168, 10240, 3),
  ('month', 'Mes completo', 1500, 720, 40960, 4);

INSERT IGNORE INTO businesses (id, name, category, detail, color, action, sort_order) VALUES
  ('business-estero', 'Hostería El Estero', 'Hospedaje', 'Habitaciones y desayuno', '#FF5E3A', 'Ver muro', 1),
  ('business-sazon', 'Sazón de la Abuela', 'Almuerzos', 'Menú del día desde $3,50', '#00A8B5', 'Pedir', 2),
  ('business-esquina', 'La Esquina 24/7', 'Abarrotes', 'Delivery en el barrio', '#84CC16', 'Comprar', 3),
  ('business-rio', 'Río Bonito Tours', 'Turismo', 'Paseos y reservas', '#FFB703', 'Reservar', 4);

INSERT IGNORE INTO stories (id, business_id, name, text, expires_at) VALUES
  ('story-estero', 'business-estero', 'Hostería El Estero', 'Habitaciones disponibles hoy', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR)),
  ('story-sazon', 'business-sazon', 'Sazón de la Abuela', 'Almuerzo del día listo', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR));
