ALTER TABLE office_expenses
  ADD COLUMN is_recurring TINYINT(1) NOT NULL DEFAULT 0 AFTER amount_cents;
