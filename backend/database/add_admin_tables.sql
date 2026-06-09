-- ========================================
-- 10. STOCK SNAPSHOTS (For Admin Analytics)
-- ========================================
CREATE TABLE IF NOT EXISTS stock_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  item_name TEXT NOT NULL,
  terminal_role TEXT NOT NULL CHECK(terminal_role IN ('REGULAR', 'VIP', 'KITCHEN')),
  snapshot_date DATE NOT NULL,
  opening_stock INTEGER NOT NULL DEFAULT 0,
  closing_stock INTEGER NOT NULL DEFAULT 0,
  sold_units INTEGER NOT NULL DEFAULT 0,
  purchase_price INTEGER NOT NULL DEFAULT 0,
  average_sell_price INTEGER NOT NULL DEFAULT 0,
  total_revenue INTEGER NOT NULL DEFAULT 0,
  total_cost INTEGER NOT NULL DEFAULT 0,
  profit INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_snapshot_date ON stock_snapshots(snapshot_date);
CREATE INDEX IF NOT EXISTS idx_snapshot_item ON stock_snapshots(item_id);
CREATE INDEX IF NOT EXISTS idx_snapshot_terminal ON stock_snapshots(terminal_role);

-- ========================================
-- 11. WAITER DAILY STATISTICS (Performance Cache)
-- ========================================
CREATE TABLE IF NOT EXISTS waiter_daily_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  waiter_id INTEGER NOT NULL,
  waiter_name TEXT NOT NULL,
  stat_date DATE NOT NULL,
  total_orders INTEGER DEFAULT 0,
  total_revenue INTEGER DEFAULT 0,
  total_items INTEGER DEFAULT 0,
  avg_order_value INTEGER DEFAULT 0,
  terminal_breakdown TEXT, -- JSON: {"REGULAR": 5000, "VIP": 10000}
  category_breakdown TEXT, -- JSON: {"BEER": 8000, "FOOD": 7000}
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(waiter_id, stat_date),
  FOREIGN KEY (waiter_id) REFERENCES waiters(id)
);

CREATE INDEX IF NOT EXISTS idx_waiter_stats_date ON waiter_daily_stats(stat_date);
CREATE INDEX IF NOT EXISTS idx_waiter_stats_waiter ON waiter_daily_stats(waiter_id);

-- ========================================
-- 12. ADMIN SETTINGS
-- ========================================
CREATE TABLE IF NOT EXISTS admin_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_password TEXT NOT NULL,
  vip_markup_type TEXT DEFAULT 'FIXED' CHECK(vip_markup_type IN ('FIXED', 'PERCENTAGE')),
  vip_markup_value INTEGER DEFAULT 500,
  low_stock_threshold INTEGER DEFAULT 10,
  auto_reorder_enabled INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Initialize with default admin password (should be changed)
INSERT OR IGNORE INTO admin_settings (id, admin_password) VALUES (1, 'admin123');
