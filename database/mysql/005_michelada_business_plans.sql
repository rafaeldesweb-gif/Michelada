ALTER TABLE business_plans
  ADD COLUMN IF NOT EXISTS description VARCHAR(240) NOT NULL DEFAULT '' AFTER name,
  ADD COLUMN IF NOT EXISTS max_photo_text_chars INT UNSIGNED NOT NULL DEFAULT 250 AFTER max_promo_cards,
  ADD COLUMN IF NOT EXISTS max_menu_items INT UNSIGNED NOT NULL DEFAULT 0 AFTER max_photo_text_chars,
  ADD COLUMN IF NOT EXISTS max_videos INT UNSIGNED NOT NULL DEFAULT 0 AFTER max_menu_items,
  ADD COLUMN IF NOT EXISTS allows_business_calls TINYINT(1) NOT NULL DEFAULT 0 AFTER allows_calls,
  ADD COLUMN IF NOT EXISTS allows_user_calls TINYINT(1) NOT NULL DEFAULT 0 AFTER allows_business_calls,
  ADD COLUMN IF NOT EXISTS includes_internal_messages TINYINT(1) NOT NULL DEFAULT 1 AFTER allows_user_calls,
  ADD COLUMN IF NOT EXISTS includes_stories TINYINT(1) NOT NULL DEFAULT 1 AFTER includes_internal_messages,
  ADD COLUMN IF NOT EXISTS editable_content TINYINT(1) NOT NULL DEFAULT 1 AFTER includes_stories,
  ADD COLUMN IF NOT EXISTS features_json JSON NULL AFTER editable_content,
  ADD COLUMN IF NOT EXISTS internet_gigabytes INT UNSIGNED NOT NULL DEFAULT 0 AFTER includes_internet,
  ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0 AFTER price_usd_cents;

UPDATE business_plans
SET active = 0
WHERE id IN ('seed', 'brisa', 'coral', 'turquesa', 'sol-caribe');

UPDATE business_plans SET features_json = CASE id
  WHEN 'basico' THEN '["1 banner principal con título y eslogan", "5 fotos con título y texto de hasta 250 caracteres", "Mensajes de textos, audios y fotos entre visitantes y negocios", "Puede crear historias", "Editar su contenido las veces que lo desee"]'
  WHEN 'impulso' THEN '["Todo lo del Plan Básico", "10 fotos con título y texto de hasta 250 caracteres", "1 vídeo promocional"]'
  WHEN 'bisness' THEN '["Todo lo del Plan Básico", "20 fotos con título y texto de hasta 250 caracteres o menú de 20 productos", "3 vídeos promocionales", "Llamadas entre negocios a través de la Red interna", "Acceso a Internet 20 Gigas/mes"]'
  WHEN 'vip' THEN '["Todo lo del Plan Básico", "30 fotos con título y texto de hasta 250 caracteres o menú de 30 productos", "5 vídeos promocionales", "Llamadas entre negocios y visitantes a través de la Red interna", "Acceso a Internet 30 Gigas/mes"]'
  WHEN 'elite' THEN '["Todo lo del Plan Básico", "50 fotos con título y texto de hasta 250 caracteres o menú de 50 productos", "10 vídeos promocionales", "Llamadas entre negocios y visitantes a través de la Red interna", "Acceso a Internet 50 Gigas/mes"]'
  ELSE COALESCE(features_json, '[]') END,
  description = CASE id
    WHEN 'basico' THEN 'La presencia esencial para empezar a mostrar tu negocio.'
    WHEN 'impulso' THEN 'Más espacio visual y un vídeo para ganar atención.'
    WHEN 'bisness' THEN 'Una vitrina amplia con menú y llamadas entre negocios.'
    WHEN 'vip' THEN 'Más catálogo, vídeos y comunicación directa con tu comunidad.'
    WHEN 'elite' THEN 'La máxima presencia para negocios que quieren aprovechar toda la Red.'
    ELSE description END,
  internet_gigabytes = CASE id
    WHEN 'bisness' THEN 20
    WHEN 'vip' THEN 30
    WHEN 'elite' THEN 50
    ELSE 0 END,
  sort_order = CASE id
    WHEN 'basico' THEN 1
    WHEN 'impulso' THEN 2
    WHEN 'bisness' THEN 3
    WHEN 'vip' THEN 4
    WHEN 'elite' THEN 5
    ELSE sort_order END,
  active = CASE id
    WHEN 'basico' THEN 1
    WHEN 'impulso' THEN 1
    WHEN 'bisness' THEN 1
    WHEN 'vip' THEN 1
    WHEN 'elite' THEN 1
    ELSE active END;

INSERT INTO business_plans (id, name, description, billing_period, max_photos, max_banners, max_promo_cards, max_photo_text_chars, max_menu_items, max_videos, allows_gif, allows_video, allows_calls, allows_business_calls, allows_user_calls, includes_internal_messages, includes_stories, editable_content, features_json, includes_internet, internet_gigabytes, price_usd_cents, sort_order)
SELECT * FROM (SELECT 'basico', 'Básico', 'La presencia esencial para empezar a mostrar tu negocio.', 'CUSTOM', 5, 1, 0, 250, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, '["1 banner principal con título y eslogan", "5 fotos con título y texto de hasta 250 caracteres", "Mensajes de textos, audios y fotos entre visitantes y negocios", "Puede crear historias", "Editar su contenido las veces que lo desee"]', 0, 0, 0, 1) AS seed WHERE NOT EXISTS (SELECT 1 FROM business_plans WHERE id = 'basico');
INSERT INTO business_plans (id, name, description, billing_period, max_photos, max_banners, max_promo_cards, max_photo_text_chars, max_menu_items, max_videos, allows_gif, allows_video, allows_calls, allows_business_calls, allows_user_calls, includes_internal_messages, includes_stories, editable_content, features_json, includes_internet, internet_gigabytes, price_usd_cents, sort_order)
SELECT * FROM (SELECT 'impulso', 'Impulso', 'Más espacio visual y un vídeo para ganar atención.', 'CUSTOM', 10, 1, 0, 250, 0, 1, 0, 1, 0, 0, 0, 1, 1, 1, '["Todo lo del Plan Básico", "10 fotos con título y texto de hasta 250 caracteres", "1 vídeo promocional"]', 0, 0, 0, 2) AS seed WHERE NOT EXISTS (SELECT 1 FROM business_plans WHERE id = 'impulso');
INSERT INTO business_plans (id, name, description, billing_period, max_photos, max_banners, max_promo_cards, max_photo_text_chars, max_menu_items, max_videos, allows_gif, allows_video, allows_calls, allows_business_calls, allows_user_calls, includes_internal_messages, includes_stories, editable_content, features_json, includes_internet, internet_gigabytes, price_usd_cents, sort_order)
SELECT * FROM (SELECT 'bisness', 'Bisness', 'Una vitrina amplia con menú y llamadas entre negocios.', 'CUSTOM', 20, 1, 0, 250, 20, 3, 0, 1, 1, 1, 0, 1, 1, 1, '["Todo lo del Plan Básico", "20 fotos con título y texto de hasta 250 caracteres o menú de 20 productos", "3 vídeos promocionales", "Llamadas entre negocios a través de la Red interna", "Acceso a Internet 20 Gigas/mes"]', 0, 20, 0, 3) AS seed WHERE NOT EXISTS (SELECT 1 FROM business_plans WHERE id = 'bisness');
INSERT INTO business_plans (id, name, description, billing_period, max_photos, max_banners, max_promo_cards, max_photo_text_chars, max_menu_items, max_videos, allows_gif, allows_video, allows_calls, allows_business_calls, allows_user_calls, includes_internal_messages, includes_stories, editable_content, features_json, includes_internet, internet_gigabytes, price_usd_cents, sort_order)
SELECT * FROM (SELECT 'vip', 'VIP', 'Más catálogo, vídeos y comunicación directa con tu comunidad.', 'CUSTOM', 30, 1, 0, 250, 30, 5, 0, 1, 1, 1, 1, 1, 1, 1, '["Todo lo del Plan Básico", "30 fotos con título y texto de hasta 250 caracteres o menú de 30 productos", "5 vídeos promocionales", "Llamadas entre negocios y visitantes a través de la Red interna", "Acceso a Internet 30 Gigas/mes"]', 0, 30, 0, 4) AS seed WHERE NOT EXISTS (SELECT 1 FROM business_plans WHERE id = 'vip');
INSERT INTO business_plans (id, name, description, billing_period, max_photos, max_banners, max_promo_cards, max_photo_text_chars, max_menu_items, max_videos, allows_gif, allows_video, allows_calls, allows_business_calls, allows_user_calls, includes_internal_messages, includes_stories, editable_content, features_json, includes_internet, internet_gigabytes, price_usd_cents, sort_order)
SELECT * FROM (SELECT 'elite', 'Elite', 'La máxima presencia para negocios que quieren aprovechar toda la Red.', 'CUSTOM', 50, 1, 0, 250, 50, 10, 0, 1, 1, 1, 1, 1, 1, 1, '["Todo lo del Plan Básico", "50 fotos con título y texto de hasta 250 caracteres o menú de 50 productos", "10 vídeos promocionales", "Llamadas entre negocios y visitantes a través de la Red interna", "Acceso a Internet 50 Gigas/mes"]', 0, 50, 0, 5) AS seed WHERE NOT EXISTS (SELECT 1 FROM business_plans WHERE id = 'elite');
