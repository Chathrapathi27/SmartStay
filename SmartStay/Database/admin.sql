-- Phase 3 additive migration. Select the existing SmartStay database before import.
-- Apply after Schema.sql (or Schema.aiven.sql) and messaging.sql. No existing data is dropped.
CREATE TABLE IF NOT EXISTS issue_reports (
  report_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reporter_id BIGINT UNSIGNED NOT NULL,
  category ENUM('listing','account','platform') NOT NULL,
  property_id BIGINT UNSIGNED NULL,
  target_user_id BIGINT UNSIGNED NULL,
  subject VARCHAR(150) NOT NULL,
  description VARCHAR(2000) NOT NULL,
  status ENUM('open','investigating','resolved','dismissed') NOT NULL DEFAULT 'open',
  resolution VARCHAR(2000) NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id) REFERENCES users(user_id),
  CONSTRAINT fk_reports_property FOREIGN KEY (property_id) REFERENCES properties(property_id),
  CONSTRAINT fk_reports_target FOREIGN KEY (target_user_id) REFERENCES users(user_id),
  CONSTRAINT fk_reports_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(user_id),
  CONSTRAINT chk_report_target CHECK (
    (category = 'listing' AND property_id IS NOT NULL AND target_user_id IS NULL) OR
    (category = 'account' AND property_id IS NULL AND target_user_id IS NOT NULL) OR
    (category = 'platform' AND property_id IS NULL AND target_user_id IS NULL)
  ),
  INDEX idx_reports_status (status, report_id),
  INDEX idx_reports_reporter (reporter_id, report_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_audit_log (
  audit_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT UNSIGNED NOT NULL,
  action ENUM('user_status','listing_status','report_status') NOT NULL,
  target_id BIGINT UNSIGNED NOT NULL,
  previous_status VARCHAR(30) NOT NULL,
  new_status VARCHAR(30) NOT NULL,
  reason VARCHAR(2000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(user_id),
  INDEX idx_audit_created (created_at, audit_id),
  INDEX idx_audit_target (action, target_id)
) ENGINE=InnoDB;
