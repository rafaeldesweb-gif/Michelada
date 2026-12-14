ALTER TABLE office_expenses
  ADD COLUMN IF NOT EXISTS is_recurring TINYINT(1) NOT NULL DEFAULT 0 AFTER amount_cents;
