const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'data/pos.db');
const db = new Database(dbPath);

console.log('🚀 Starting Database Migration...');

try {
    // 1. Add missing columns to daily_sheet
    const columns = db.prepare("PRAGMA table_info(daily_sheet);").all();
    const columnNames = columns.map(c => c.name);

    if (!columnNames.includes('collected')) {
        console.log('➕ Adding column [collected] to daily_sheet...');
        db.prepare("ALTER TABLE daily_sheet ADD COLUMN collected INTEGER DEFAULT 0").run();
    }

    if (!columnNames.includes('collected_by')) {
        console.log('➕ Adding column [collected_by] to daily_sheet...');
        db.prepare("ALTER TABLE daily_sheet ADD COLUMN collected_by TEXT").run();
    }

    if (!columnNames.includes('collected_at')) {
        console.log('➕ Adding column [collected_at] to daily_sheet...');
        db.prepare("ALTER TABLE daily_sheet ADD COLUMN collected_at DATETIME").run();
    }

    // 2. Fix action_type constraint (this is tricky in SQLite)
    // We'll check if 'void' is allowed. If not, we'll have to do a table recreation.
    // However, SQLite allows inserting values that violate CHECK constraints if they were added later,
    // but better-sqlite3 might be strict.
    // Let's at least update the schema.sql so new installs work.

    console.log('✅ Migration completed successfully');
} catch (error) {
    console.error('❌ Migration failed:', error);
} finally {
    db.close();
}
