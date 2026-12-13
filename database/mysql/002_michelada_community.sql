CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(40) PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_plans (
  id VARCHAR(20) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(240) NOT NULL DEFAULT '',
  billing_period VARCHAR(20) NOT NULL,
  max_photos INT UNSIGNED NOT NULL,
  max_banners INT UNSIGNED NOT NULL,
  max_promo_cards INT UNSIGNED NOT NULL,
  max_photo_text_chars INT UNSIGNED NOT NULL DEFAULT 250,
  max_menu_items INT UNSIGNED NOT NULL DEFAULT 0,
  max_videos INT UNSIGNED NOT NULL DEFAULT 0,
  allows_gif TINYINT(1) NOT NULL DEFAULT 0,
  allows_video TINYINT(1) NOT NULL DEFAULT 0,
  allows_calls TINYINT(1) NOT NULL DEFAULT 0,
  allows_business_calls TINYINT(1) NOT NULL DEFAULT 0,
  allows_user_calls TINYINT(1) NOT NULL DEFAULT 0,
  includes_internal_messages TINYINT(1) NOT NULL DEFAULT 1,
  includes_stories TINYINT(1) NOT NULL DEFAULT 1,
  editable_content TINYINT(1) NOT NULL DEFAULT 1,
  features_json JSON NOT NULL,
  includes_internet TINYINT(1) NOT NULL DEFAULT 0,
  internet_gigabytes INT UNSIGNED NOT NULL DEFAULT 0,
  price_usd_cents INT UNSIGNED NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_subscriptions (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  plan_id VARCHAR(20) NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_business_subscriptions_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  CONSTRAINT fk_business_subscriptions_plan FOREIGN KEY (plan_id) REFERENCES business_plans(id),
  INDEX idx_business_subscriptions_active (business_id, status, ends_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_media (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  storage_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  media_kind VARCHAR(20) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_business_media_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  INDEX idx_business_media_order (business_id, media_kind, sort_order)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_banners (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  media_id CHAR(36) NOT NULL,
  title VARCHAR(120) NOT NULL,
  body VARCHAR(300) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  CONSTRAINT fk_business_banners_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  CONSTRAINT fk_business_banners_media FOREIGN KEY (media_id) REFERENCES business_media(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS promo_cards (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  title VARCHAR(120) NOT NULL,
  body VARCHAR(500) NOT NULL,
  price_text VARCHAR(80) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_promo_cards_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_locations (
  business_id CHAR(36) PRIMARY KEY,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  address VARCHAR(240) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_business_locations_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reservations (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  starts_at DATETIME NOT NULL,
  guests INT UNSIGNED NOT NULL DEFAULT 1,
  notes VARCHAR(500) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reservations_business FOREIGN KEY (business_id) REFERENCES businesses(id),
  CONSTRAINT fk_reservations_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_reservations_business_time (business_id, starts_at, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS delivery_orders (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  items_json JSON NOT NULL,
  delivery_address VARCHAR(300) NOT NULL,
  total_usd_cents INT UNSIGNED NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_delivery_orders_business FOREIGN KEY (business_id) REFERENCES businesses(id),
  CONSTRAINT fk_delivery_orders_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_delivery_orders_business_status (business_id, status, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS job_offers (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  title VARCHAR(140) NOT NULL,
  description TEXT NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_job_offers_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS job_applications (
  id CHAR(36) PRIMARY KEY,
  job_offer_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  message VARCHAR(1000) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_job_applications_offer FOREIGN KEY (job_offer_id) REFERENCES job_offers(id) ON DELETE CASCADE,
  CONSTRAINT fk_job_applications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_job_applications_user_offer (job_offer_id, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS conversations (
  id CHAR(36) PRIMARY KEY,
  kind VARCHAR(20) NOT NULL DEFAULT 'DIRECT',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS conversation_members (
  conversation_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (conversation_id, user_id),
  CONSTRAINT fk_conversation_members_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_conversation_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS conversation_messages (
  id CHAR(36) PRIMARY KEY,
  conversation_id CHAR(36) NOT NULL,
  sender_id CHAR(36) NOT NULL,
  kind VARCHAR(20) NOT NULL DEFAULT 'TEXT',
  body TEXT NULL,
  storage_path VARCHAR(500) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_conversation_messages_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_conversation_messages_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_conversation_messages_time (conversation_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS local_calls (
  id CHAR(36) PRIMARY KEY,
  conversation_id CHAR(36) NOT NULL,
  caller_id CHAR(36) NOT NULL,
  callee_id CHAR(36) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'RINGING',
  started_at DATETIME NULL,
  ended_at DATETIME NULL,
  CONSTRAINT fk_local_calls_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id),
  CONSTRAINT fk_local_calls_caller FOREIGN KEY (caller_id) REFERENCES users(id),
  CONSTRAINT fk_local_calls_callee FOREIGN KEY (callee_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS internet_activations (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  plan_id VARCHAR(40) NOT NULL,
  access_code VARCHAR(32) NULL,
  payment_order_id CHAR(36) NULL,
  started_at DATETIME NOT NULL,
  expires_at DATETIME NULL,
  megabytes_total BIGINT UNSIGNED NULL,
  megabytes_used BIGINT UNSIGNED NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  CONSTRAINT fk_internet_activations_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_internet_activations_plan FOREIGN KEY (plan_id) REFERENCES internet_plans(id),
  CONSTRAINT fk_internet_activations_payment FOREIGN KEY (payment_order_id) REFERENCES payment_orders(id),
  INDEX idx_internet_activations_user_status (user_id, status, expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS network_sessions (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  activation_id CHAR(36) NULL,
  device_hash CHAR(64) NOT NULL,
  ip_address VARCHAR(45) NULL,
  mac_address VARCHAR(32) NULL,
  connected_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  disconnected_at DATETIME NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'CONNECTED',
  CONSTRAINT fk_network_sessions_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_network_sessions_activation FOREIGN KEY (activation_id) REFERENCES internet_activations(id),
  INDEX idx_network_sessions_active (user_id, status, disconnected_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS network_traffic (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id CHAR(36) NOT NULL,
  measured_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  bytes_down BIGINT UNSIGNED NOT NULL DEFAULT 0,
  bytes_up BIGINT UNSIGNED NOT NULL DEFAULT 0,
  external_blocked TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_network_traffic_session FOREIGN KEY (session_id) REFERENCES network_sessions(id) ON DELETE CASCADE,
  INDEX idx_network_traffic_time (session_id, measured_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cash_register_entries (
  id CHAR(36) PRIMARY KEY,
  recorded_by CHAR(36) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  amount_usd_cents INT NOT NULL,
  reference_code VARCHAR(80) NULL,
  notes VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cash_register_user FOREIGN KEY (recorded_by) REFERENCES users(id),
  INDEX idx_cash_register_date (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_ledger (
  id CHAR(36) PRIMARY KEY,
  payment_order_id CHAR(36) NULL,
  direction VARCHAR(20) NOT NULL,
  amount_usd_cents INT NOT NULL,
  provider_reference VARCHAR(140) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payment_ledger_order FOREIGN KEY (payment_order_id) REFERENCES payment_orders(id),
  INDEX idx_payment_ledger_date (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS announcements (
  id CHAR(36) PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_by CHAR(36) NOT NULL,
  CONSTRAINT fk_announcements_user FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS floating_ads (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NULL,
  title VARCHAR(160) NOT NULL,
  body VARCHAR(500) NULL,
  target_url VARCHAR(500) NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_by CHAR(36) NOT NULL,
  CONSTRAINT fk_floating_ads_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE SET NULL,
  CONSTRAINT fk_floating_ads_user FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notification_events (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  kind VARCHAR(40) NOT NULL,
  title VARCHAR(160) NOT NULL,
  body VARCHAR(500) NOT NULL,
  read_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notification_events_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notification_events_user (user_id, read_at, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id CHAR(36) NULL,
  action VARCHAR(80) NOT NULL,
  target_type VARCHAR(50) NULL,
  target_id VARCHAR(80) NULL,
  metadata_json JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_events_user FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_events_date (created_at)
) ENGINE=InnoDB;

INSERT IGNORE INTO categories (id, name, sort_order) VALUES
  ('hospedaje', 'Hospedaje', 1), ('desayunos', 'Desayunos', 2), ('almuerzos', 'Almuerzos', 3),
  ('comidas', 'Comidas', 4), ('reservas', 'Reservas', 5), ('turismo', 'Turismo', 6),
  ('compras', 'Compras', 7), ('abarrotes', 'Abarrotes', 8), ('ferreteria', 'Ferretería', 9);

INSERT INTO business_plans (id, name, description, billing_period, max_photos, max_banners, max_promo_cards, max_photo_text_chars, max_menu_items, max_videos, allows_gif, allows_video, allows_calls, allows_business_calls, allows_user_calls, includes_internal_messages, includes_stories, editable_content, features_json, includes_internet, internet_gigabytes, price_usd_cents, sort_order) VALUES
  ('basico', 'Básico', 'La presencia esencial para empezar a mostrar tu negocio.', 'CUSTOM', 5, 1, 0, 250, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, '["1 banner principal con título y eslogan", "5 fotos con título y texto de hasta 250 caracteres", "Mensajes de textos, audios y fotos entre visitantes y negocios", "Puede crear historias", "Editar su contenido las veces que lo desee"]', 0, 0, 0, 1),
  ('impulso', 'Impulso', 'Más espacio visual y un vídeo para ganar atención.', 'CUSTOM', 10, 1, 0, 250, 0, 1, 0, 1, 0, 0, 0, 1, 1, 1, '["Todo lo del Plan Básico", "10 fotos con título y texto de hasta 250 caracteres", "1 vídeo promocional"]', 0, 0, 0, 2),
  ('bisness', 'Bisness', 'Una vitrina amplia con menú y llamadas entre negocios.', 'CUSTOM', 20, 1, 0, 250, 20, 3, 0, 1, 1, 1, 0, 1, 1, 1, '["Todo lo del Plan Básico", "20 fotos con título y texto de hasta 250 caracteres o menú de 20 productos", "3 vídeos promocionales", "Llamadas entre negocios a través de la Red interna", "Acceso a Internet 20 Gigas/mes"]', 0, 20, 0, 3),
  ('vip', 'VIP', 'Más catálogo, vídeos y comunicación directa con tu comunidad.', 'CUSTOM', 30, 1, 0, 250, 30, 5, 0, 1, 1, 1, 1, 1, 1, 1, '["Todo lo del Plan Básico", "30 fotos con título y texto de hasta 250 caracteres o menú de 30 productos", "5 vídeos promocionales", "Llamadas entre negocios y visitantes a través de la Red interna", "Acceso a Internet 30 Gigas/mes"]', 0, 30, 0, 4),
  ('elite', 'Elite', 'La máxima presencia para negocios que quieren aprovechar toda la Red.', 'CUSTOM', 50, 1, 0, 250, 50, 10, 0, 1, 1, 1, 1, 1, 1, 1, '["Todo lo del Plan Básico", "50 fotos con título y texto de hasta 250 caracteres o menú de 50 productos", "10 vídeos promocionales", "Llamadas entre negocios y visitantes a través de la Red interna", "Acceso a Internet 50 Gigas/mes"]', 0, 50, 0, 5)
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), billing_period = VALUES(billing_period), max_photos = VALUES(max_photos), max_banners = VALUES(max_banners), max_promo_cards = VALUES(max_promo_cards), max_photo_text_chars = VALUES(max_photo_text_chars), max_menu_items = VALUES(max_menu_items), max_videos = VALUES(max_videos), allows_gif = VALUES(allows_gif), allows_video = VALUES(allows_video), allows_calls = VALUES(allows_calls), allows_business_calls = VALUES(allows_business_calls), allows_user_calls = VALUES(allows_user_calls), includes_internal_messages = VALUES(includes_internal_messages), includes_stories = VALUES(includes_stories), editable_content = VALUES(editable_content), features_json = VALUES(features_json), includes_internet = VALUES(includes_internet), internet_gigabytes = VALUES(internet_gigabytes), price_usd_cents = VALUES(price_usd_cents), sort_order = VALUES(sort_order), active = 1;
