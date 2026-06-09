const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
const db = new Database(dbPath);

console.log('\n=== ALL TABLES IN DATABASE ===');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log(tables.map(t => t.name).join(', '));

console.log('\n=== TABLE 4 STATUS ===');
const table4 = db.prepare('SELECT * FROM tables WHERE id = 4').get();
console.log(JSON.stringify(table4, null, 2));

console.log('\n=== DAILY SHEET FOR TABLE 4 ===');
const dailySheet = db.prepare(`
    SELECT * FROM daily_sheet
    WHERE table_id = 4
    AND action_type != 'void'
    ORDER BY timestamp DESC
    LIMIT 10
`).all();
console.log(JSON.stringify(dailySheet, null, 2));

// Check if there are any non-billed items for table 4
console.log('\n=== CHECKING FOR ACTIVE ORDERS ON TABLE 4 ===');
const activeOrders = db.prepare(`
    SELECT COUNT(*) as count FROM daily_sheet
    WHERE table_id = 4
    AND action_type IN ('order', 'kitchen_print')
`).get();
console.log('Active order items:', activeOrders.count);

// Fix table 4 status if it has items
if (activeOrders.count > 0 && table4.status === 'available') {
    console.log('\n=== FIXING TABLE 4 STATUS ===');
    db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('occupied', 4);
    console.log('✅ Table 4 status updated to OCCUPIED');

    const updated = db.prepare('SELECT * FROM tables WHERE id = 4').get();
    console.log('Updated table:', JSON.stringify(updated, null, 2));
}

db.close();
