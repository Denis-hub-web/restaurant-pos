-- Triple Nine Vibe Lounge POS System
-- SQLite Database Schema
-- Created: 2026-01-20

-- ========================================
-- 1. WAITERS TABLE
-- ========================================
CREATE TABLE IF NOT EXISTS waiters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  passcode TEXT NOT NULL,  -- 6-digit PIN
  photo_path TEXT,
  role TEXT NOT NULL CHECK(role IN ('WAITER', 'CASHIER', 'ADMIN')),
  is_active INTEGER DEFAULT 1,
  is_ghost INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT (datetime('now', '+3 hours')),
  updated_at DATETIME DEFAULT (datetime('now', '+3 hours'))
);

-- Index for fast passcode lookups
CREATE INDEX IF NOT EXISTS idx_waiters_passcode ON waiters(passcode);
CREATE INDEX IF NOT EXISTS idx_waiters_role ON waiters(role);

-- ========================================
-- 2. ITEMS TABLE (Menu Items)
-- ========================================
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL, -- Relaxed category constraint to allow descriptive labels
  buy_price REAL DEFAULT 0,
  sell_price_regular REAL DEFAULT 0,
  sell_price_vip REAL DEFAULT 0,
  stock_type TEXT CHECK(stock_type IN ('REGULAR', 'VIP', 'NONE')) DEFAULT 'NONE',  -- NONE for food
  requires_kitchen INTEGER DEFAULT 0,  -- 1 for FOOD
  is_available INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now', '+3 hours')),
  updated_at DATETIME DEFAULT (datetime('now', '+3 hours'))
);

-- Index for fast category filtering
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);
CREATE INDEX IF NOT EXISTS idx_items_available ON items(is_available);

-- ========================================
-- 3. INVENTORY TABLE (Stock Management)
-- ========================================
CREATE TABLE IF NOT EXISTS inventory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  stock_pool TEXT NOT NULL CHECK(stock_pool IN ('REGULAR', 'VIP')),
  initial_stock INTEGER DEFAULT 0,
  current_stock INTEGER DEFAULT 0,
  last_updated DATETIME DEFAULT (datetime('now', '+3 hours')),
  FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
  UNIQUE(item_id, stock_pool)
);

-- Index for fast stock lookups
CREATE INDEX IF NOT EXISTS idx_inventory_item ON inventory(item_id);
CREATE INDEX IF NOT EXISTS idx_inventory_pool ON inventory(stock_pool);

-- ========================================
-- 4. TABLES TABLE (Per-Waiter Virtual Tables)
-- ========================================
-- Each waiter gets their own set of 15 virtual tables
-- Waiter A's T-01 is independent from Waiter B's T-01
CREATE TABLE IF NOT EXISTS tables (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_number INTEGER NOT NULL,
  waiter_id INTEGER NOT NULL,
  status TEXT CHECK(status IN ('available', 'occupied', 'billed')) DEFAULT 'available',
  opened_at DATETIME,
  closed_at DATETIME,
  FOREIGN KEY (waiter_id) REFERENCES waiters(id) ON DELETE CASCADE,
  UNIQUE(table_number, waiter_id)
);

-- Tables are created dynamically for each waiter upon registration
-- See migrate_per_waiter_tables.js for initial population

-- ========================================
-- 5. DAILY SHEET TABLE (Central Truth)
-- ========================================
CREATE TABLE IF NOT EXISTS daily_sheet (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  waiter_id INTEGER NOT NULL,
  waiter_name TEXT NOT NULL,
  table_id INTEGER,
  item_id INTEGER NOT NULL,
  item_name TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  price REAL NOT NULL,
  total_line REAL NOT NULL,
  terminal_role TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK(action_type IN ('order', 'kitchen_print', 'bill_print', 'increment')),
  collected INTEGER DEFAULT 0,
  collected_by TEXT,
  collected_at DATETIME,
  timestamp DATETIME DEFAULT (datetime('now', '+3 hours')),
  FOREIGN KEY (waiter_id) REFERENCES waiters(id),
  FOREIGN KEY (table_id) REFERENCES tables(id),
  FOREIGN KEY (item_id) REFERENCES items(id)
);

-- Indexes for fast filtering and analytics
CREATE INDEX IF NOT EXISTS idx_daily_sheet_waiter ON daily_sheet(waiter_id);
CREATE INDEX IF NOT EXISTS idx_daily_sheet_table ON daily_sheet(table_id);
CREATE INDEX IF NOT EXISTS idx_daily_sheet_timestamp ON daily_sheet(timestamp);
CREATE INDEX IF NOT EXISTS idx_daily_sheet_action ON daily_sheet(action_type);
CREATE INDEX IF NOT EXISTS idx_daily_sheet_terminal ON daily_sheet(terminal_role);

-- ========================================
-- 6. SETTINGS TABLE
-- ========================================
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at DATETIME DEFAULT (datetime('now', '+3 hours'))
);

-- Initialize default settings
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('restaurant_name', 'Triple Nine Vibe Lounge'),
  ('logo_path', '/uploads/logo.png'),
  ('primary_server', '192.168.1.1'),
  ('secondary_server', '192.168.1.2'),
  ('email_admin', 'admin@triplenine.com'),
  ('email_cashier', 'cashier@triplenine.com'),
  ('backup_path', 'D:\\backup'),
  ('session_timeout', '300'),  -- 5 minutes
  ('watermark_opacity', '30');

-- ========================================
-- 7. ROLE LOCKS TABLE (System-wide control)
-- ========================================
CREATE TABLE IF NOT EXISTS role_locks (
  role TEXT PRIMARY KEY,
  is_locked INTEGER DEFAULT 0,
  updated_at DATETIME DEFAULT (datetime('now', '+3 hours'))
);

-- Initialize default role locks
INSERT OR IGNORE INTO role_locks (role, is_locked) VALUES
  ('ADMIN', 0),
  ('CASHIER', 0),
  ('WAITER', 0),
  ('KITCHEN', 0),
  ('REGULAR', 0),
  ('VIP', 0);

-- ========================================
-- 7. AUDIT LOG TABLE (Track Changes)
-- ========================================
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  user_name TEXT,
  action TEXT NOT NULL,
  table_name TEXT,
  record_id INTEGER,
  old_value TEXT,
  new_value TEXT,
  details TEXT,
  timestamp DATETIME DEFAULT (datetime('now', '+3 hours')),
  FOREIGN KEY (user_id) REFERENCES waiters(id)
);

CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_log(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id);

-- ========================================
-- TRIGGERS FOR UPDATED_AT
-- ========================================
CREATE TRIGGER IF NOT EXISTS update_waiters_timestamp 
AFTER UPDATE ON waiters
BEGIN
  UPDATE waiters SET updated_at = (datetime('now', '+3 hours')) WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_items_timestamp 
AFTER UPDATE ON items
BEGIN
  UPDATE items SET updated_at = (datetime('now', '+3 hours')) WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_inventory_timestamp 
AFTER UPDATE ON inventory
BEGIN
  UPDATE inventory SET last_updated = (datetime('now', '+3 hours')) WHERE id = NEW.id;
END;

-- ========================================
-- 8. REGULAR ITEMS TABLE (Separate Inventory)
-- ========================================
CREATE TABLE IF NOT EXISTS regular_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL, -- 'BEER', 'SOFT_DRINK', 'SPIRITS', 'FOOD'
  purchase_price INTEGER DEFAULT 0,
  sell_price INTEGER NOT NULL,
  current_stock INTEGER DEFAULT 0,
  is_available INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now', '+3 hours')),
  updated_at DATETIME DEFAULT (datetime('now', '+3 hours'))
);

CREATE INDEX IF NOT EXISTS idx_regular_items_category ON regular_items(category);
CREATE INDEX IF NOT EXISTS idx_regular_items_available ON regular_items(is_available);

CREATE TRIGGER IF NOT EXISTS update_regular_items_timestamp 
AFTER UPDATE ON regular_items
BEGIN
  UPDATE regular_items SET updated_at = (datetime('now', '+3 hours')) WHERE id = NEW.id;
END;

-- ========================================
-- 9. VIP ITEMS TABLE (Separate Inventory)
-- ========================================
CREATE TABLE IF NOT EXISTS vip_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL, -- 'BEER', 'SOFT_DRINK', 'SPIRITS', 'FOOD'
  purchase_price INTEGER DEFAULT 0,
  sell_price INTEGER NOT NULL,
  current_stock INTEGER DEFAULT 0,
  is_available INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now', '+3 hours')),
  updated_at DATETIME DEFAULT (datetime('now', '+3 hours'))
);

CREATE INDEX IF NOT EXISTS idx_vip_items_category ON vip_items(category);
CREATE INDEX IF NOT EXISTS idx_vip_items_available ON vip_items(is_available);

CREATE TRIGGER IF NOT EXISTS update_vip_items_timestamp 
AFTER UPDATE ON vip_items
BEGIN
  UPDATE vip_items SET updated_at = (datetime('now', '+3 hours')) WHERE id = NEW.id;
END;

-- ========================================
-- SEED DATA (Default Admin & Sample Waiter)
-- ========================================
INSERT OR IGNORE INTO waiters (id, name, passcode, photo_path, role, is_active) VALUES
  (1, 'System Admin', '000000', NULL, 'ADMIN', 1),
  (2, 'Kitchen Staff', '111111', NULL, 'WAITER', 1),
  (3, 'Regular Bar', '222222', NULL, 'WAITER', 1),
  (4, 'VIP Bar', '333333', NULL, 'WAITER', 1),
  (5, 'Cashier', '444444', NULL, 'CASHIER', 1);

-- ========================================
-- 10. STORE INVENTORY TABLES
-- ========================================

-- Central Store for bottles
CREATE TABLE IF NOT EXISTS store_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  purchase_price REAL DEFAULT 0,
  current_stock INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT (datetime('now', '+3 hours')),
  updated_at DATETIME DEFAULT (datetime('now', '+3 hours'))
);

-- Distribution/Transfer history
CREATE TABLE IF NOT EXISTS store_transfers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  store_item_id INTEGER NOT NULL,
  target_terminal TEXT NOT NULL CHECK(target_terminal IN ('REGULAR', 'VIP')),
  target_item_id INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  sender_name TEXT NOT NULL,
  timestamp DATETIME DEFAULT (datetime('now', '+3 hours')),
  details TEXT,
  FOREIGN KEY (store_item_id) REFERENCES store_items(id)
);

CREATE INDEX IF NOT EXISTS idx_store_items_name ON store_items(name);

CREATE TABLE IF NOT EXISTS v2_table_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_id INTEGER NOT NULL,
  opened_by_waiter_id INTEGER,
  opened_by_waiter_name TEXT,
  opened_at DATETIME DEFAULT (datetime('now', '+3 hours')),
  closed_at DATETIME,
  payment_method TEXT,
  total REAL DEFAULT 0,
  FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE CASCADE,
  FOREIGN KEY (opened_by_waiter_id) REFERENCES waiters(id)
);

CREATE INDEX IF NOT EXISTS idx_v2_sessions_table ON v2_table_sessions(table_id);
CREATE INDEX IF NOT EXISTS idx_v2_sessions_open ON v2_table_sessions(table_id, closed_at);

CREATE TABLE IF NOT EXISTS v2_session_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  added_by_waiter_id INTEGER,
  added_by_waiter_name TEXT,
  item_id INTEGER,
  item_name TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  price REAL NOT NULL,
  total_line REAL NOT NULL,
  terminal_role TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'sent', 'billed', 'void')) DEFAULT 'pending',
  created_at DATETIME DEFAULT (datetime('now', '+3 hours')),
  updated_at DATETIME DEFAULT (datetime('now', '+3 hours')),
  FOREIGN KEY (session_id) REFERENCES v2_table_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (added_by_waiter_id) REFERENCES waiters(id)
);

CREATE INDEX IF NOT EXISTS idx_v2_session_items_session ON v2_session_items(session_id);
CREATE INDEX IF NOT EXISTS idx_v2_session_items_status ON v2_session_items(status);
CREATE INDEX IF NOT EXISTS idx_v2_session_items_terminal ON v2_session_items(terminal_role);

CREATE TABLE IF NOT EXISTS v2_ledger_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER,
  table_id INTEGER,
  waiter_id INTEGER,
  waiter_name TEXT,
  terminal_role TEXT,
  action TEXT NOT NULL,
  item_id INTEGER,
  item_name TEXT,
  qty INTEGER,
  price REAL,
  total_line REAL,
  timestamp DATETIME DEFAULT (datetime('now', '+3 hours')),
  FOREIGN KEY (session_id) REFERENCES v2_table_sessions(id) ON DELETE SET NULL,
  FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL,
  FOREIGN KEY (waiter_id) REFERENCES waiters(id)
);

CREATE INDEX IF NOT EXISTS idx_v2_ledger_timestamp ON v2_ledger_events(timestamp);
CREATE INDEX IF NOT EXISTS idx_v2_ledger_action ON v2_ledger_events(action);
CREATE INDEX IF NOT EXISTS idx_v2_ledger_table ON v2_ledger_events(table_id);
CREATE INDEX IF NOT EXISTS idx_store_transfers_timestamp ON store_transfers(timestamp);

-- Trigger for update_store_items_timestamp
CREATE TRIGGER IF NOT EXISTS update_store_items_timestamp 
AFTER UPDATE ON store_items
BEGIN
  UPDATE store_items SET updated_at = (datetime('now', '+3 hours')) WHERE id = NEW.id;
END;
