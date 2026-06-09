// Comprehensive Table Status Sync Script
// Ensures table status matches actual order state

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
const db = new Database(dbPath);

console.log('\n=== TABLE STATUS SYNCHRONIZATION ===\n');

// Get all tables
const allTables = db.prepare('SELECT * FROM tables ORDER BY waiter_id, table_number').all();

let fixed = 0;
let correct = 0;

allTables.forEach(table => {
    // Check for active items (non-billed)
    const activeItems = db.prepare(`
        SELECT COUNT(*) as count 
        FROM daily_sheet
        WHERE table_id = ?
        AND action_type IN ('order', 'kitchen_print')
    `).get(table.id);

    const shouldBe = activeItems.count > 0 ? 'occupied' : 'available';

    if (table.status !== shouldBe) {
        console.log(`❌ Table ${table.table_number} (Waiter ${table.waiter_id})`);
        console.log(`   Current: ${table.status}`);
        console.log(`   Should be: ${shouldBe}`);
        console.log(`   Items: ${activeItems.count}`);

        db.prepare('UPDATE tables SET status = ? WHERE id = ?').run(shouldBe, table.id);
        console.log(`   ✅ FIXED\n`);
        fixed++;
    } else {
        correct++;
    }
});

console.log(`\n=== SYNC COMPLETE ===`);
console.log(`✅ Correct: ${correct} tables`);
console.log(`🔧 Fixed: ${fixed} tables`);
console.log(`📊 Total: ${allTables.length} tables\n`);

db.close();
