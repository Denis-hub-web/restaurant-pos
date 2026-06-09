-- ========================================
-- EMAIL NOTIFICATION SYSTEM TABLES
-- ========================================

-- Email SMTP Configuration
CREATE TABLE IF NOT EXISTS email_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  smtp_host TEXT DEFAULT 'smtp.gmail.com',
  smtp_port INTEGER DEFAULT 587,
  smtp_user TEXT,
  smtp_password TEXT, -- Google App Password
  from_email TEXT DEFAULT 'ispaceventure@gmail.com',
  from_name TEXT DEFAULT 'Triple Nine POS',
  is_configured INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Initialize with default Gmail settings
INSERT OR IGNORE INTO email_settings (id, smtp_host, smtp_port, from_email, from_name) 
VALUES (1, 'smtp.gmail.com', 587, 'ispaceventure@gmail.com', 'Triple Nine POS');

-- Email Recipients
CREATE TABLE IF NOT EXISTS email_recipients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alert_type TEXT NOT NULL, -- 'low_stock', 'daily_summary', 'weekly_report', 'revenue_milestone', 'staff_performance'
  email TEXT NOT NULL,
  name TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Email Alert Schedule Configuration
CREATE TABLE IF NOT EXISTS email_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alert_type TEXT NOT NULL UNIQUE,
  enabled INTEGER DEFAULT 1,
  schedule_time TEXT, -- '23:00' for daily, 'Sunday 23:59' for weekly
  threshold_value INTEGER, -- For low stock, revenue milestones, etc.
  last_sent DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Initialize alert configurations
INSERT OR IGNORE INTO email_alerts (alert_type, enabled, schedule_time, threshold_value) VALUES
('low_stock', 1, NULL, 10),
('daily_summary', 1, '23:00', NULL),
('weekly_report', 1, 'Sunday 23:59', NULL),
('revenue_milestone', 1, NULL, 100000),
('staff_performance', 1, NULL, NULL);

-- Email Sending Log
CREATE TABLE IF NOT EXISTS email_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alert_type TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  subject TEXT,
  sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  status TEXT DEFAULT 'sent', -- 'sent', 'failed', 'pending'
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_email_log_type ON email_log(alert_type);
CREATE INDEX IF NOT EXISTS idx_email_log_status ON email_log(status);
CREATE INDEX IF NOT EXISTS idx_email_log_sent_at ON email_log(sent_at);
