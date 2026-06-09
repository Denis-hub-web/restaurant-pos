// Database Migration: Convert to Per-Waiter Virtual Tables
// Run this script to migrate from shared tables to per-waiter tables

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
const db = new Database(dbPath);

console.log('🔄 Starting table migration to per-waiter virtual tables...\n');

try {
    // Disable foreign keys temporarily for migration
    db.pragma('foreign_keys = OFF');

    // Start transaction
    db.prepare('BEGIN').run();

    // Step 1: Check if tables table exists
    console.log('📦 Step 1: Checking for existing tables table...');
    const tableExists = db.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='table' AND name='tables'
  `).get();

    if (tableExists) {
        console.log('   Found existing tables table, creating backup...');
        db.prepare(`
      CREATE TABLE tables_backup AS 
      SELECT * FROM tables
    `).run();
        console.log('✅ Backup created');

        // Drop old tables table
        console.log('🗑️  Dropping old tables table...');
        db.prepare('DROP TABLE tables').run();
        console.log('✅ Old table dropped\n');
    } else {
        console.log('   No existing tables table found (fresh database or first run)\n');
    }

    // Step 2: Create new tables schema
    console.log('🏗️  Step 2: Creating new tables schema with waiter_id...');
    db.prepare(`
    CREATE TABLE tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_number INTEGER NOT NULL,
      waiter_id INTEGER NOT NULL,
      status TEXT CHECK(status IN ('available', 'occupied', 'billed')) DEFAULT 'available',
      opened_at DATETIME,
      closed_at DATETIME,
      FOREIGN KEY (waiter_id) REFERENCES waiters(id) ON DELETE CASCADE,
      UNIQUE(table_number, waiter_id)
    )
  `).run();
    console.log('✅ New schema created\n');

    // Step 3: Get all active waiters
    console.log('👥 Step 3: Fetching active waiters...');
    const waiters = db.prepare(`
    SELECT id, name FROM waiters WHERE is_active = 1
  `).all();

    if (waiters.length === 0) {
        console.log('⚠️  No active waiters found! Creating tables for System Admin only...');
        // Get system admin
        const admin = db.prepare(`SELECT id, name FROM waiters ORDER BY id LIMIT 1`).get();
        if (admin) {
            waiters.push(admin);
        }
    }

    console.log(`   Found ${waiters.length} waiter(s)\n`);

    // Step 4: Create 15 tables for each waiter
    console.log('🎲 Step 4: Creating virtual tables for each waiter...');
    const insertStmt = db.prepare(`
    INSERT INTO tables (table_number, waiter_id, status)
    VALUES (?, ?, 'available')
  `);

    let totalCreated = 0;
    for (const waiter of waiters) {
        for (let tableNum = 1; tableNum <= 15; tableNum++) {
            insertStmt.run(tableNum, waiter.id);
            totalCreated++;
        }
        console.log(`   ✓ Created 15 tables for ${waiter.name} (ID: ${waiter.id})`);
    }
    console.log(`\n✅ Total tables created: ${totalCreated}\n`);

    // Step 5: Verify
    console.log('🔍 Step 5: Verifying migration...');
    const tableCount = db.prepare('SELECT COUNT(*) as count FROM tables').get();
    console.log(`   Total table records: ${tableCount.count}`);
    console.log(`   Expected: ${waiters.length * 15}`);

    if (tableCount.count === waiters.length * 15) {
        console.log('✅ Verification passed!\n');
    } else {
        throw new Error('Table count mismatch!');
    }

    // Commit transaction
    db.prepare('COMMIT').run();

    // Re-enable foreign keys
    db.pragma('foreign_keys = ON');

    console.log('🎉 Migration completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   - Waiters with tables: ${waiters.length}`);
    console.log(`   - Tables per waiter: 15`);
    console.log(`   - Total virtual tables: ${totalCreated}`);
    console.log('\n💡 Next Steps:');
    console.log('   1. Restart the backend server (npm run dev)');
    console.log('   2. Update backend routes to filter by waiter_id');
    console.log('   3. Update frontend to pass waiterId in requests');

    if (tableExists) {
        console.log('   4. Backup saved in tables_backup table (can be dropped later)');
    }

} catch (error) {
    // Rollback on error
    console.error('\n❌ Migration failed:', error.message);
    console.error('Stack:', error.stack);
    console.log('\n🔙 Rolling back changes...');

    try {
        db.prepare('ROLLBACK').run();
        console.log('✅ Transaction rolled back');

        // Attempt to restore from backup if it exists
        const backupExists = db.prepare(`
      SELECT name FROM sqlite_master 
      WHERE type='table' AND name='tables_backup'
    `).get();

        if (backupExists) {
            db.prepare('DROP TABLE IF EXISTS tables').run();
            db.prepare('ALTER TABLE tables_backup RENAME TO tables').run();
            console.log('✅ Restored from backup');
        }
    } catch (rollbackError) {
        console.error('❌ Rollback failed:', rollbackError.message);
        console.error('⚠️  Manual intervention required!');
    }
} finally {
    db.close();
}
