const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'pos.db');
const db = new Database(dbPath);

console.log('🚀 Running Store Inventory Migration...');

try {
    db.exec(`
        -- Central Store for bottles
        CREATE TABLE IF NOT EXISTS store_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          category TEXT NOT NULL,
          purchase_price REAL DEFAULT 0,
          current_stock INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- Distribution/Transfer history
        CREATE TABLE IF NOT EXISTS store_transfers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          store_item_id INTEGER NOT NULL,
          target_terminal TEXT NOT NULL CHECK(target_terminal IN ('REGULAR', 'VIP')),
          target_item_id INTEGER NOT NULL,
          qty INTEGER NOT NULL,
          sender_name TEXT NOT NULL,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          details TEXT,
          FOREIGN KEY (store_item_id) REFERENCES store_items(id)
        );

        CREATE INDEX IF NOT EXISTS idx_store_items_name ON store_items(name);
        CREATE INDEX IF NOT EXISTS idx_store_transfers_timestamp ON store_transfers(timestamp);

        -- Trigger for update_store_items_timestamp
        CREATE TRIGGER IF NOT EXISTS update_store_items_timestamp 
        AFTER UPDATE ON store_items
        BEGIN
          UPDATE store_items SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
        END;
    `);

    console.log('✅ Store Inventory tables created successfully.');
} catch (error) {
    console.error('❌ Migration failed:', error.message);
} finally {
    db.close();
}
