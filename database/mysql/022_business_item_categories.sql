ALTER TABLE business_content_items
  ADD COLUMN category_id VARCHAR(40) NULL AFTER business_id,
  ADD INDEX idx_business_content_category (category_id);
