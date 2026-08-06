CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'operativo') NOT NULL DEFAULT 'operativo',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  failed_login_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_at DATETIME NULL,
  telegram_chat_id BIGINT NULL UNIQUE,
  telegram_link_code_hash CHAR(64) NULL,
  telegram_link_code_expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vpns (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  description TEXT NULL,
  vpn_type ENUM('normal', 'permanent') NOT NULL DEFAULT 'normal',
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_user_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_vpns_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS assignments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vpn_id INT UNSIGNED NOT NULL,
  starts_at DATE NOT NULL,
  ends_at DATE NOT NULL,
  detail TEXT NULL,
  assigned_by_user_id INT UNSIGNED NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  disabled_by_user_id INT UNSIGNED NULL,
  disabled_at DATETIME NULL,
  disable_detail TEXT NULL,
  updated_by_user_id INT UNSIGNED NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  open_vpn_id INT UNSIGNED GENERATED ALWAYS AS (CASE WHEN disabled_at IS NULL THEN vpn_id ELSE NULL END) STORED,
  CONSTRAINT chk_assignment_period CHECK (ends_at >= starts_at),
  CONSTRAINT uq_open_assignment_per_vpn UNIQUE (open_vpn_id),
  CONSTRAINT fk_assignments_vpn FOREIGN KEY (vpn_id) REFERENCES vpns(id),
  CONSTRAINT fk_assignments_assigned_by FOREIGN KEY (assigned_by_user_id) REFERENCES users(id),
  CONSTRAINT fk_assignments_disabled_by FOREIGN KEY (disabled_by_user_id) REFERENCES users(id),
  CONSTRAINT fk_assignments_updated_by FOREIGN KEY (updated_by_user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id INT UNSIGNED NULL,
  event_type VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id INT UNSIGNED NULL,
  metadata JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_created_at (created_at),
  INDEX idx_audit_entity (entity_type, entity_id),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id)
);
