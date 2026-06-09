// Delete Jan 30, 2026 records from daily_sheet
console.log('🔧 Deleting Jan 30, 2026 records from daily_sheet...');

// Direct database connection using better-sqlite3
const Database = require('better-sqlite3');
const path = require('path');

try {
    // Open database directly
    const db = new Database(path.join(__dirname, 'database', 'pos.db'));
    
    // First, show what will be deleted
    console.log('\n📋 Preview - Records to be deleted:');
    const preview = db.prepare(`
        SELECT 
            COUNT(*) as total_records,
            GROUP_CONCAT(DISTINCT waiter_name) as waiters,
            GROUP_CONCAT(DISTINCT action_type) as actions,
            MIN(timestamp) as earliest,
            MAX(timestamp) as latest
        FROM daily_sheet 
        WHERE date(timestamp) = '2026-01-30'
    `).get();
    
    console.log(`Total records: ${preview.total_records}`);
    console.log(`Waiters: ${preview.waiters || 'None'}`);
    console.log(`Actions: ${preview.actions || 'None'}`);
    console.log(`Time range: ${preview.earliest} to ${preview.latest}`);
    
    // Show sample records
    console.log('\n📝 Sample records to be deleted:');
    const samples = db.prepare(`
        SELECT 
            timestamp,
            waiter_name,
            item_name,
            action_type,
            total_line
        FROM daily_sheet 
        WHERE date(timestamp) = '2026-01-30'
        LIMIT 5
    `).all();
    
    samples.forEach(record => {
        console.log(`  ${record.timestamp} | ${record.waiter_name} | ${record.item_name} | ${record.action_type} | Tsh ${record.total_line}`);
    });
    
    // Delete the records
    console.log('\n🗑️  Deleting records...');
    const deleteStmt = db.prepare('DELETE FROM daily_sheet WHERE date(timestamp) = "2026-01-30"');
    const result = deleteStmt.run();
    
    console.log(`✅ Deleted ${result.changes} records`);
    
    // Verify deletion
    console.log('\n📊 Verification - Remaining records:');
    const verify = db.prepare(`
        SELECT 
            date(timestamp) as date,
            COUNT(*) as count
        FROM daily_sheet 
        WHERE date(timestamp) IN ('2026-01-29', '2026-01-30')
        GROUP BY date(timestamp)
        ORDER BY date(timestamp)
    `).all();
    
    verify.forEach(row => {
        console.log(`  ${row.date}: ${row.count} records`);
    });
    
    if (verify.length === 0) {
        console.log('  No records found for Jan 29 or Jan 30');
    }
    
    console.log('\n✅ Deletion complete!');
    db.close();
    
} catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
}
