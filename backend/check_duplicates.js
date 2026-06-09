const Database = require('better-sqlite3');
const db = new Database('./data/pos.db');

console.log('=== CHECKING FOR DUPLICATE ENTRIES ===\n');

// Get recent entries grouped by table, item, time
const duplicates = db.prepare(`
    SELECT 
        table_id,
        item_name,
        qty,
        action_type,
        terminal_role,
        waiter_name,
        timestamp,
        COUNT(*) as count
    FROM daily_sheet
    WHERE date(timestamp) = date('now')
    GROUP BY table_id, item_name, qty, datetime(timestamp, 'start of minute')
    HAVING COUNT(*) > 1
    ORDER BY timestamp DESC
`).all();

console.log(`Found ${duplicates.length} duplicate groups:\n`);

duplicates.forEach(dup => {
    console.log(`Table ${dup.table_id} - ${dup.item_name} x${dup.qty}`);
    console.log(`  Count: ${dup.count} duplicates`);
    console.log(`  Time: ${dup.timestamp}`);
    console.log(`  Action: ${dup.action_type}`);
    console.log(`  Terminal: ${dup.terminal_role}`);
    console.log('');
});

// Show actual duplicate records
console.log('\n=== ACTUAL DUPLICATE RECORDS ===\n');
const allDups = db.prepare(`
    SELECT * FROM daily_sheet
    WHERE item_name = 'BEEF SUPU'
    AND date(timestamp) = date('now')
    ORDER BY timestamp DESC
    LIMIT 10
`).all();

allDups.forEach((entry, i) => {
    console.log(`${i + 1}. ID: ${entry.id} | Table: ${entry.table_id} | ${entry.item_name} x${entry.qty}`);
    console.log(`   Time: ${entry.timestamp} | Action: ${entry.action_type} | Terminal: ${entry.terminal_role}`);
});

dbclose();
