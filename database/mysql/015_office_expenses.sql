CREATE TABLE IF NOT EXISTS office_expenses (
  id VARCHAR(40) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(240) NOT NULL DEFAULT '',
  amount_cents BIGINT UNSIGNED NOT NULL DEFAULT 0,
  period_start DATE NULL,
  period_end DATE NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  updated_by CHAR(36) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_office_expenses_sort (sort_order)
) ENGINE=InnoDB;

INSERT INTO office_expenses (id, name, description, amount_cents, sort_order)
VALUES
  ('electricity', 'Luz', 'Consumo eléctrico de la oficina.', 0, 1),
  ('rent', 'Alquiler', 'Alquiler del local de la oficina.', 0, 2),
  ('internet-account', 'Cuenta de Internet', 'Servicio de Internet contratado para la oficina.', 0, 3),
  ('administrator-salary', 'Sueldo del Administrador', 'Pago del administrador de la oficina.', 0, 4),
  ('water', 'Agua', 'Servicio de agua de la oficina.', 0, 5),
  ('municipal-expenses', 'Gastos Municipales', 'Tasas y obligaciones municipales.', 0, 6),
  ('repairs', 'Reparaciones', 'Mantenimiento y reparaciones del local.', 0, 7),
  ('other', 'Otros gastos', 'Otros gastos necesarios para la operación.', 0, 8)
ON DUPLICATE KEY UPDATE id = VALUES(id);
