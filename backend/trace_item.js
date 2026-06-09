const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data/pos.db');
const db = new Database(dbPath);

const testItem = '0BSSEION'; // I saw this in recent transfers

console.log(`--- AUDIT FOR ITEM: ${testItem} ---`);

// 1. Current stock
const store = db.prepare('SELECT current_stock FROM store_items WHERE name = ?').get(testItem);
const regular = db.prepare('SELECT current_stock FROM regular_items WHERE name = ?').get(testItem);
const vip = db.prepare('SELECT current_stock FROM vip_items WHERE name = ?').get(testItem);

console.log('Current Store Stock:', store?.current_stock);
console.log('Current Regular Bar Stock:', regular?.current_stock);
console.log('Current VIP Bar Stock:', vip?.current_stock);

// 2. Sales
const sales = db.prepare(`
    SELECT terminal_role, SUM(qty) as total_qty, SUM(total_line) as total_rev 
    FROM daily_sheet 
    WHERE item_name = ? AND action_type = 'order'
    GROUP BY terminal_role
`).all(testItem);
console.log('\nSales Summary:', JSON.stringify(sales, null, 2));

// 3. Transfers
const transfers = db.prepare(`
    SELECT target_terminal, SUM(qty) as total_qty 
    FROM store_transfers t
    JOIN store_items si ON t.store_item_id = si.id
    WHERE si.name = ?
    GROUP BY target_terminal
`).all(testItem);
console.log('\nTransfers Summary:', JSON.stringify(transfers, null, 2));

// 4. Trace the Opening Balance logic
// Open = Remaining - Transfers + Sales
const s_reg = sales.find(s => s.terminal_role === 'REGULAR')?.total_qty || 0;
const t_reg = transfers.find(t => t.target_terminal === 'REGULAR')?.total_qty || 0;
const r_reg = regular?.current_stock || 0;

const open_reg = r_reg - t_reg + s_reg;
console.log(`\nCalculated Opening Regular: ${r_reg} (Rem) - ${t_reg} (Trans) + ${s_reg} (Sold) = ${open_reg}`);

db.close();
