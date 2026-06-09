const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'data/pos.db');
const menuPath = path.join(__dirname, '../src/data/menu.json');

// Define which categories should go to the kitchen
const KITCHEN_CATEGORIES = [
    'Snacks & Bites',
    'Meat & Poultry',
    'Fish',
    'Soups & Mchemsho',
    'Chips',
    'Traditional & Sides',
    'Eggs',
    'Fruit & Vegetable'
];

async function syncMenu() {
    console.log('🔄 Starting Menu Sync to SQLite...');

    if (!fs.existsSync(menuPath)) {
        console.error('❌ menu.json not found at:', menuPath);
        return;
    }

    const menuData = JSON.parse(fs.readFileSync(menuPath, 'utf8'));
    const db = new Database(dbPath);

    // 1. Re-apply schema with DROP to reset constraints
    console.log('🗑️ Resetting items and inventory tables...');
    db.exec('DROP TABLE IF EXISTS inventory');
    db.exec('DROP TABLE IF EXISTS items');

    const schemaPath = path.join(__dirname, 'database/schema.sql');
    if (fs.existsSync(schemaPath)) {
        const schema = fs.readFileSync(schemaPath, 'utf8');
        db.exec(schema);
        console.log('✅ Schema re-applied (clean state)');
    }

    const insert = db.prepare(`
        INSERT OR REPLACE INTO items (
            id, name, category, sell_price_regular, sell_price_vip, 
            requires_kitchen, is_available
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const transaction = db.transaction((items) => {
        for (const item of items) {
            const requiresKitchen = KITCHEN_CATEGORIES.includes(item.category) ? 1 : 0;
            insert.run(
                item.id,
                item.name,
                item.category,
                item.price || item.sellPriceRegular || 0,
                item.price || item.sellPriceVip || 0,
                requiresKitchen,
                item.isAvailable ? 1 : 0
            );
        }
    });

    try {
        transaction(menuData);
        console.log(`✅ Successfully synced ${menuData.length} items to the database.`);

        // Quick verification
        const count = db.prepare('SELECT count(*) as count FROM items').get();
        console.log(`📊 Total items in DB now: ${count.count}`);

        const kitchenCount = db.prepare('SELECT count(*) as count FROM items WHERE requires_kitchen = 1').get();
        console.log(`👨‍🍳 Kitchen items: ${kitchenCount.count}`);

    } catch (error) {
        console.error('❌ Sync failed:', error);
    } finally {
        db.close();
    }
}

syncMenu();
