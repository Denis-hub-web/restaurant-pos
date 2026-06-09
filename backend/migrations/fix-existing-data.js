// Migration: Fix existing data
// 1. Free all tables stuck in 'billed' status
// 2. Optionally adjust timestamps if they were wrong

const dbManager = require('../database/db');
const { getEATTimestamp } = require('../utils/timezone');

async function migrate() {
    console.log('=== MIGRATION: Fix Existing Data ===');
    console.log('Started at:', getEATTimestamp());
    
    const db = dbManager.getDatabase();
    
    try {
        // 1. Count tables stuck in 'billed' status
        const billedTables = db.prepare(`
            SELECT COUNT(*) as count FROM tables WHERE status = 'billed'
        `).get();
        
        console.log(`\n📊 Found ${billedTables.count} tables stuck in 'billed' status`);
        
        // 2. Free all tables that are 'billed' -> set to 'available'
        if (billedTables.count > 0) {
            const result = db.prepare(`
                UPDATE tables 
                SET status = 'available', opened_at = NULL
                WHERE status = 'billed'
            `).run();
            
            console.log(`✅ Freed ${result.changes} tables (billed -> available)`);
        }
        
        // 3. Show current daily_sheet timestamp samples for verification
        const recentEntries = db.prepare(`
            SELECT id, timestamp, item_name, action_type 
            FROM daily_sheet 
            ORDER BY id DESC 
            LIMIT 5
        `).all();
        
        console.log('\n📅 Recent daily_sheet timestamps (for verification):');
        recentEntries.forEach(entry => {
            console.log(`  ID ${entry.id}: ${entry.timestamp} | ${entry.item_name} | ${entry.action_type}`);
        });
        
        // 4. Log migration in audit
        const admin = db.prepare('SELECT id FROM waiters WHERE role = ? LIMIT 1').get('ADMIN');
        if (admin) {
            db.prepare(`
                INSERT INTO audit_log (user_id, action, details, timestamp)
                VALUES (?, ?, ?, ?)
            `).run(admin.id, 'MIGRATION', `Fixed ${billedTables.count} billed tables -> available`, getEATTimestamp());
        }
        
        console.log('\n=== MIGRATION COMPLETE ===\n');
        
    } catch (error) {
        console.error('❌ Migration error:', error);
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    migrate().then(() => {
        process.exit(0);
    });
} else {
    module.exports = migrate;
}
