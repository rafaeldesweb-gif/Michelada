ALTER TABLE internet_plans
  ADD COLUMN IF NOT EXISTS bandwidth_mbps DECIMAL(10,2) UNSIGNED NOT NULL DEFAULT 10 AFTER megabytes;

UPDATE internet_plans SET bandwidth_mbps = CASE id
  WHEN 'day' THEN 10
  WHEN 'weekend' THEN 15
  WHEN 'weekly' THEN 20
  WHEN 'month' THEN 25
  ELSE bandwidth_mbps
END;

UPDATE business_plans SET price_usd_cents = CASE id
  WHEN 'basico' THEN 2500
  WHEN 'impulso' THEN 5000
  WHEN 'bisness' THEN 10000
  WHEN 'vip' THEN 15000
  WHEN 'elite' THEN 25000
  ELSE price_usd_cents
END WHERE price_usd_cents = 0;

CREATE TABLE IF NOT EXISTS promo_plans (
  id VARCHAR(40) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  price_usd_cents INT UNSIGNED NOT NULL,
  duration_days INT UNSIGNED NOT NULL DEFAULT 30,
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

INSERT INTO promo_plans (id, name, price_usd_cents, duration_days, active, sort_order) VALUES
  ('PROMO_VIDEO', 'Vídeos promocionales', 500, 30, 1, 1),
  ('BANNER', 'Anuncios en banner principal', 250, 30, 1, 2)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  price_usd_cents = VALUES(price_usd_cents),
  duration_days = VALUES(duration_days),
  active = VALUES(active),
  sort_order = VALUES(sort_order);
