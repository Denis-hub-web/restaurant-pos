const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
const db = new Database(dbPath);

console.log('\n=== CHECKING WHAT TABLE 1 WOULD RETURN ===\n');

// Simulate the API call for Table 1
const waiter1 = db.prepare('SELECT * FROM waiters WHERE id = 1').get();
console.log('Waiter:', waiter1.name);

// Check tables for waiter 1
const tables = db.prepare(`
    SELECT * FROM tables 
    WHERE waiter_id = 1
    ORDER BY table_number
`).all();

console.log(`\nTables for ${waiter1.name}:`);
tables.forEach(t => {
    console.log(`  Table ${t.table_number} (ID: ${t.id}) - Status: ${t.status}`);
});

// Find which table has table_number = 1
const table1 = db.prepare(`
    SELECT * FROM tables 
    WHERE waiter_id = 1 AND table_number = 1
`).get();

console.log(`\n=== TABLE NUMBER 1 (ID: ${table1.id}) ===`);

// Check items on this specific table ID
const items = db.prepare(`
    SELECT * FROM daily_sheet
    WHERE table_id = ?
    ORDER BY timestamp DESC
`).all(table1.id);

console.log(`Items in daily_sheet for table_id ${table1.id}:`);
if (items.length === 0) {
    console.log('  (none)');
} else {
    items.forEach(item => {
        console.log(`  - ${item.item_name} x${item.qty} (${item.action_type}) at ${item.timestamp}`);
    });
}

// Now check what the frontend might be seeing
console.log('\n=== FETCHING ORDERS FOR TABLE (simulating frontend) ===');
const orders = db.prepare(`
    SELECT * FROM daily_sheet 
    WHERE table_id = ?
    ORDER BY timestamp DESC
`).all(table1.id);

console.log(`API would return ${orders.length} items for table_id ${table1.id}`);

// Check if maybe there's confusion with table number vs table id
console.log('\n=== POSSIBLE CONFUSION: Checking table_id = 1 ===');
const confusedItems = db.prepare(`
    SELECT * FROM daily_sheet
    WHERE table_id = 1
    ORDER BY timestamp DESC
`).all();

console.log(`Items with table_id = 1: ${confusedItems.length}`);
confusedItems.forEach(item => {
    console.log(`  - ${item.item_name} x${item.qty} (${item.action_type})`);
});

db.close();
