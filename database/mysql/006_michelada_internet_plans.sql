INSERT INTO internet_plans (id, name, price_usd_cents, duration_hours, megabytes, active, sort_order) VALUES
  ('day', 'Pase del día', 100, 24, 1024, 1, 1),
  ('weekend', 'Fin de semana', 250, 72, 3072, 1, 2),
  ('weekly', 'Semanal', 500, 168, 10240, 1, 3),
  ('month', 'Mes completo', 1500, 720, 40960, 1, 4)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  price_usd_cents = VALUES(price_usd_cents),
  duration_hours = VALUES(duration_hours),
  megabytes = VALUES(megabytes),
  active = VALUES(active),
  sort_order = VALUES(sort_order);
