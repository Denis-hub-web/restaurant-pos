// Database Initialization Script
// Run this once to set up the database

const dbManager = require('./db');
const path = require('path');

async function initializeDatabase() {
    console.log('🔧 Initializing Triple Nine Vibe Lounge POS Database...\n');

    try {
        // Initialize database
        const db = dbManager.initialize();

        // Verify tables were created
        const tables = db.prepare(`
      SELECT name FROM sqlite_master 
      WHERE type='table' 
      ORDER BY name
    `).all();

        console.log('\n📋 Created Tables:');
        tables.forEach(table => {
            console.log(`  - ${table.name}`);
        });

        // Verify seed data
        const waiters = db.prepare('SELECT id, name, role FROM waiters').all();
        console.log('\n👥 Seed Waiters:');
        waiters.forEach(w => {
            console.log(`  - ${w.name} (${w.role}) - ID: ${w.id}`);
        });

        // Verify tables
        const tableCount = db.prepare('SELECT COUNT(*) as count FROM tables').get();
        console.log(`\n🪑 Tables Created: ${tableCount.count}`);

        // Get database stats
        const stats = dbManager.getStats();
        console.log('\n📊 Database Statistics:');
        console.log(`  - Active Waiters: ${stats.waiters.count}`);
        console.log(`  - Available Items: ${stats.items.count}`);
        console.log(`  - Orders Today: ${stats.orders_today.count}`);
        console.log(`  - Revenue Today: ${stats.revenue_today.total} TZS`);

        console.log('\n✅ Database initialization complete!');
        console.log(`📁 Database location: ${dbManager.dbPath}`);

    } catch (error) {
        console.error('\n❌ Initialization failed:', error);
        process.exit(1);
    }
}

// Run if executed directly
if (require.main === module) {
    initializeDatabase()
        .then(() => process.exit(0))
        .catch(err => {
            console.error(err);
            process.exit(1);
        });
}

module.exports = initializeDatabase;
