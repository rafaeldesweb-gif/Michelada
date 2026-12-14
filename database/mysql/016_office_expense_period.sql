ALTER TABLE office_expenses
  ADD COLUMN IF NOT EXISTS period_start DATE NULL AFTER amount_cents,
  ADD COLUMN IF NOT EXISTS period_end DATE NULL AFTER period_start;
