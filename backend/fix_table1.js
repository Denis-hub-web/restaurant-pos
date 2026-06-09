const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
const db = new Database(dbPath);

console.log('\n=== CHECKING TABLE 1 STATUS ===');

// Check table 1
const table1 = db.prepare('SELECT * FROM tables WHERE table_number = 1 AND waiter_id = 1').get();
console.log('Table 1 status:', JSON.stringify(table1, null, 2));

// Check items on table 1
const items = db.prepare(`
    SELECT * FROM daily_sheet
    WHERE table_id = 1
    AND action_type IN ('order', 'kitchen_print')
    ORDER BY timestamp DESC
`).all();

console.log(`\nItems on Table 1: ${items.length}`);
items.forEach(item => {
    console.log(`- ${item.item_name} x${item.qty} (${item.action_type})`);
});

// Fix if needed
if (items.length > 0 && table1.status === 'available') {
    console.log('\n⚠️ INCONSISTENCY DETECTED!');
    console.log('Table has items but status is "available"');
    console.log('Fixing...');

    db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('occupied', table1.id);

    const fixed = db.prepare('SELECT * FROM tables WHERE id = ?').get(table1.id);
    console.log('✅ Fixed! New status:', fixed.status);
}

db.close();
