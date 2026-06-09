const Database = require('better-sqlite3');
const path = require('path');

const dbManager = require('./db');
dbManager.initialize();
const db = dbManager.getDatabase();

console.log('🚀 Importing existing drinks to Store...');

try {
    // 1. Get all unique items from Regular and VIP tables that aren't FOOD
    const regularItems = db.prepare("SELECT name, category, purchase_price FROM regular_items WHERE category != 'FOOD'").all();
    const vipItems = db.prepare("SELECT name, category, purchase_price FROM vip_items WHERE category != 'FOOD'").all();

    // Combine and deduplicate by name
    const itemMap = new Map();
    [...regularItems, ...vipItems].forEach(item => {
        if (!itemMap.has(item.name)) {
            itemMap.set(item.name, item);
        }
    });

    const items = Array.from(itemMap.values());
    console.log(`Found ${items.length} total drink items across both bars.`);

    // 2. Insert into store_items with initial quantity of 100
    const insert = db.prepare(`
        INSERT OR IGNORE INTO store_items (name, category, purchase_price, current_stock)
        VALUES (?, ?, ?, 100)
    `);

    let importedCount = 0;
    const runInsert = db.transaction((items) => {
        for (const item of items) {
            const result = insert.run(item.name, item.category, item.purchase_price);
            if (result.changes > 0) importedCount++;
        }
    });

    runInsert(items);

    console.log(`✅ Successfully imported ${importedCount} items to Store with 100 quantity each.`);
} catch (error) {
    console.error('❌ Import failed:', error.message);
} finally {
    db.close();
}
