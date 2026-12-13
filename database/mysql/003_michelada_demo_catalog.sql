/* Campos públicos de la tarjeta enriquecida y relación administrador-negocio. */
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS title VARCHAR(160) NULL AFTER name,
  ADD COLUMN IF NOT EXISTS description VARCHAR(500) NULL AFTER detail,
  ADD COLUMN IF NOT EXISTS address VARCHAR(240) NULL AFTER action,
  ADD COLUMN IF NOT EXISTS latitude DECIMAL(10,7) NULL AFTER address,
  ADD COLUMN IF NOT EXISTS longitude DECIMAL(10,7) NULL AFTER latitude,
  ADD COLUMN IF NOT EXISTS phone VARCHAR(40) NULL AFTER longitude,
  ADD COLUMN IF NOT EXISTS hours VARCHAR(100) NULL AFTER phone,
  ADD COLUMN IF NOT EXISTS price_range VARCHAR(10) NULL AFTER hours,
  ADD COLUMN IF NOT EXISTS rating DECIMAL(2,1) NULL AFTER price_range,
  ADD COLUMN IF NOT EXISTS photo_url VARCHAR(500) NULL AFTER rating,
  ADD COLUMN IF NOT EXISTS video_url VARCHAR(500) NULL AFTER photo_url;

CREATE TABLE IF NOT EXISTS business_admins (
  business_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (business_id),
  UNIQUE KEY uq_business_admin_user (user_id),
  CONSTRAINT fk_business_admins_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  CONSTRAINT fk_business_admins_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT IGNORE INTO categories (id, name, sort_order) VALUES
  ('hamburguesas-callejeras', 'Hamburguesas callejeras', 10),
  ('cocteles', 'Cócteles', 11),
  ('desayunos', 'Desayunos', 12),
  ('ropa', 'Ropa', 13),
  ('abarrotes', 'Abarrotes', 14),
  ('comidas', 'Comidas', 15),
  ('peluquerias', 'Peluquerías', 16),
  ('gimnasios', 'Gimnasios', 17),
  ('hoteles', 'Hoteles', 18),
  ('restaurantes', 'Restaurantes', 19);

/*
 * Los 3 visitantes, Adarvel y los 200 administradores se cargan con
 * server/src/seed.mjs porque las contraseñas usan scrypt y no deben guardarse
 * en texto plano dentro de esta migración.
 */
