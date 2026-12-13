CREATE TABLE IF NOT EXISTS business_ratings (
  id CHAR(36) PRIMARY KEY,
  business_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_business_ratings_score CHECK (score BETWEEN 1 AND 5),
  CONSTRAINT fk_business_ratings_business FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  CONSTRAINT fk_business_ratings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_business_rating_user (business_id, user_id),
  INDEX idx_business_ratings_business (business_id, score)
) ENGINE=InnoDB;
