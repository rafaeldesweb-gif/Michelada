CREATE TABLE IF NOT EXISTS router_settings (
  id TINYINT UNSIGNED PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  mode VARCHAR(20) NOT NULL DEFAULT 'ACCESS_POINT',
  ssid VARCHAR(64) NOT NULL,
  channel VARCHAR(8) NOT NULL DEFAULT 'AUTO',
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  schedule_enabled TINYINT(1) NOT NULL DEFAULT 1,
  timezone VARCHAR(80) NOT NULL DEFAULT 'America/Caracas',
  days_json JSON NOT NULL,
  start_time TIME NOT NULL DEFAULT '06:00:00',
  end_time TIME NOT NULL DEFAULT '23:00:00',
  updated_by CHAR(36) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_router_settings_updated_by FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

INSERT INTO router_settings (id, name, mode, ssid, channel, enabled, schedule_enabled, timezone, days_json, start_time, end_time)
VALUES (1, 'Antena principal', 'ACCESS_POINT', 'Michelada-Red', 'AUTO', 1, 1, 'America/Caracas', '["MON","TUE","WED","THU","FRI","SAT","SUN"]', '06:00:00', '23:00:00')
ON DUPLICATE KEY UPDATE id = id;
