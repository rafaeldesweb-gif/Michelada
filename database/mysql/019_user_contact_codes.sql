ALTER TABLE users
  ADD COLUMN IF NOT EXISTS contact_code VARCHAR(24) NULL UNIQUE AFTER email;

UPDATE users
SET contact_code = CONCAT('MIC-', UPPER(SUBSTRING(REPLACE(id, '-', ''), 1, 16)))
WHERE contact_code IS NULL OR contact_code = '';

ALTER TABLE users
  MODIFY COLUMN contact_code VARCHAR(24) NOT NULL;
