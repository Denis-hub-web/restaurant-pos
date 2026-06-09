// SQLite Database Connection Wrapper
// Triple Nine Vibe Lounge POS System

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class DatabaseManager {
  constructor() {
    this.db = null;
    this.dbPath = path.join(__dirname, '../data/pos.db');
    this.schemaPath = path.join(__dirname, 'schema.sql');
  }

  /**
   * Initialize database connection and create tables if needed
   */
  initialize() {
    try {
      // Ensure data directory exists
      const dataDir = path.dirname(this.dbPath);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      // Open database connection
      this.db = new Database(this.dbPath, {
        verbose: process.env.SQL_VERBOSE === '1' ? console.log : undefined,
        timeout: 5000
      });

      this.db.pragma('busy_timeout = 5000');

      // Enable foreign keys
      this.db.pragma('foreign_keys = ON');

      const isUncPath = /^\\\\/.test(this.dbPath) || /^\\\\\?\\UNC\\/.test(this.dbPath);
      this.db.pragma(isUncPath ? 'journal_mode = DELETE' : 'journal_mode = WAL');

      // Run schema initialization
      this.runSchema();

      // Ghost User Migration
      try {
        const columns = this.db.prepare("PRAGMA table_info(waiters)").all();
        const hasGhost = columns.some(c => c.name === 'is_ghost');
        if (!hasGhost) {
          this.db.prepare("ALTER TABLE waiters ADD COLUMN is_ghost INTEGER DEFAULT 0").run();
          console.log('✅ Added is_ghost column to waiters table');
        }

        // Ensure initial ghost user exists
        const ghost = this.db.prepare("SELECT id FROM waiters WHERE name = 'Ghost Master' OR is_ghost = 1").get();
        if (!ghost) {
          this.db.prepare(`
            INSERT INTO waiters (name, passcode, role, is_active, is_ghost)
            VALUES (?, ?, ?, 1, 1)
          `).run('Ghost Master', '999999', 'ADMIN');
          console.log('✅ Created Ghost User: Ghost Master (999999)');
        }

        // Ensure standard system admin exists
        const admin = this.db.prepare("SELECT id FROM waiters WHERE name = 'System Admin' AND role = 'ADMIN'").get();
        if (!admin) {
          this.db.prepare(`
            INSERT INTO waiters (name, passcode, role, is_active, is_ghost)
            VALUES (?, ?, ?, 1, 0)
          `).run('System Admin', '000000', 'ADMIN');
          console.log('✅ Created System Admin (000000)');
        }

        // Role locks initialization
        try {
          const locks = this.db.prepare("SELECT COUNT(*) as count FROM role_locks").get();
          if (locks.count === 0) {
            const seedLocks = this.db.transaction(() => {
              const insert = this.db.prepare("INSERT OR IGNORE INTO role_locks (role, is_locked) VALUES (?, 0)");
              ['ADMIN', 'CASHIER', 'WAITER', 'KITCHEN', 'REGULAR', 'VIP'].forEach(role => insert.run(role));
            });
            seedLocks();
            console.log('✅ Seeded default role locks');
          }
        } catch (lockError) {
          console.warn('⚠️ role_locks seeding skipped, might already exist from schema.sql');
        }
      } catch (migrateError) {
        console.error('⚠️ Ghost migration skipped or failed:', migrateError.message);
      }

      console.log('✅ Database initialized successfully');
      return this.db;
    } catch (error) {
      console.error('❌ Database initialization failed:', error);
      throw error;
    }
  }

  /**
   * Execute schema.sql to create all tables
   */
  runSchema() {
    try {
      const schema = fs.readFileSync(this.schemaPath, 'utf8');
      this.db.exec(schema);
      console.log('✅ Database schema applied');
    } catch (error) {
      console.error('❌ Schema execution failed:', error);
      throw error;
    }
  }

  /**
   * Get database instance
   */
  getDatabase() {
    if (!this.db) {
      this.initialize();
    }
    return this.db;
  }

  /**
   * Close database connection
   */
  close() {
    if (this.db) {
      this.db.close();
      console.log('Database connection closed');
    }
  }

  /**
   * Execute a query with parameters
   */
  run(sql, params = []) {
    return this.db.prepare(sql).run(params);
  }

  /**
   * Get single row
   */
  get(sql, params = []) {
    return this.db.prepare(sql).get(params);
  }

  /**
   * Get multiple rows
   */
  all(sql, params = []) {
    return this.db.prepare(sql).all(params);
  }

  /**
   * Execute transaction
   */
  transaction(callback) {
    const transaction = this.db.transaction(callback);
    return transaction();
  }

  /**
   * Backup database to specified path
   */
  async backup(backupPath) {
    try {
      const backup = await this.db.backup(backupPath);
      console.log(`✅ Database backed up to ${backupPath}`);
      return backup;
    } catch (error) {
      console.error('❌ Backup failed:', error);
      throw error;
    }
  }

  /**
   * Get database statistics
   */
  getStats() {
    const stats = {
      waiters: this.get('SELECT COUNT(*) as count FROM waiters WHERE is_active = 1'),
      items: this.get('SELECT COUNT(*) as count FROM items WHERE is_available = 1'),
      orders_today: this.get(`
        SELECT COUNT(DISTINCT table_id) as count 
        FROM daily_sheet 
        WHERE DATE(timestamp) = DATE('now') AND action_type = 'bill_print'
      `),
      revenue_today: this.get(`
        SELECT COALESCE(SUM(total_line), 0) as total 
        FROM daily_sheet 
        WHERE DATE(timestamp) = DATE('now') AND action_type = 'order'
      `)
    };
    return stats;
  }
}

// Singleton instance
const dbManager = new DatabaseManager();

module.exports = dbManager;
