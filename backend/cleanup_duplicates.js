// Clean up duplicate daily sheet entries
// This removes duplicate records created by the old buggy send-to-kitchen logic

const Database = require('better-sqlite3');
const db = new Database('./data/pos.db');

console.log('\n=== CLEANING UP DUPLICATE DAILY SHEET ENTRIES ===\n');

// Find and remove duplicates - keep only the LATEST entry for each group
const result = db.prepare(`
    DELETE FROM daily_sheet
    WHERE id NOT IN (
        SELECT MAX(id)
        FROM daily_sheet
        GROUP BY table_id, item_id, qty, price, action_type, 
                 datetime(timestamp, 'start of minute')
    )
`).run();

console.log(`✅ Removed ${result.changes} duplicate entries\n`);

// Show summary
const total = db.prepare('SELECT COUNT(*) as count FROM daily_sheet').get();
console.log(`📊 Total daily sheet entries remaining: ${total.count}\n`);

db.close();
console.log('✅ Done! Duplicates cleaned up.');
