CREATE TABLE IF NOT EXISTS message_thread_hides (
  user_id CHAR(36) NOT NULL,
  contact_id CHAR(36) NOT NULL,
  hidden_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, contact_id),
  CONSTRAINT fk_message_thread_hides_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_message_thread_hides_contact FOREIGN KEY (contact_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
