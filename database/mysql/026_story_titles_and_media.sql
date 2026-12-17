ALTER TABLE stories
  ADD COLUMN title VARCHAR(80) NOT NULL DEFAULT 'Historia de la red' AFTER name,
  ADD COLUMN media_kind VARCHAR(20) NOT NULL DEFAULT 'TEXT' AFTER photo_url;
