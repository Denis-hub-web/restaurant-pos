const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
const db = new Database(dbPath);

console.log('\n=== CHECKING ALL ACTIVE ITEMS ===');

// Get all non-billed items
const activeItems = db.prepare(`
    SELECT table_id, item_name, qty, action_type, waiter_name, timestamp
    FROM daily_sheet
    WHERE action_type IN ('order', 'kitchen_print')
    ORDER BY table_id, timestamp DESC
`).all();

console.log(`Total active items: ${activeItems.length}\n`);

// Group by table
const byTable = {};
activeItems.forEach(item => {
    if (!byTable[item.table_id]) {
        byTable[item.table_id] = [];
    }
    byTable[item.table_id].push(item);
});

Object.keys(byTable).forEach(tableId => {
    console.log(`\n=== Table ${tableId} (${byTable[tableId][0].waiter_name}) ===`);
    byTable[tableId].forEach(item => {
        console.log(`  - ${item.item_name} x${item.qty} (${item.action_type})`);
    });

    // Check table status
    const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(parseInt(tableId));
    if (table) {
        console.log(`  Status: ${table.status} (should be: ${byTable[tableId].length > 0 ? 'occupied' : 'available'})`);

        if (byTable[tableId].length > 0 && table.status === 'available') {
            console.log(`  ⚠️ FIXING: Updating to occupied`);
            db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('occupied', table.id);
        }
    }
});

db.close();

console.log('\n✅ Status check complete');
