const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
const db = new Database(dbPath);

console.log('\n=== TABLE 4 STATUS CHECK ===');

// Find table 4 for System Admin
const table4 = db.prepare(`
    SELECT t.*, w.name as waiter_name 
    FROM tables t
    LEFT JOIN waiters w ON t.waiter_id = w.id
    WHERE t.id = 4
`).get();

console.log('Table 4 Info:', JSON.stringify(table4, null, 2));

// Check for orders on table 4
const orders = db.prepare(`
    SELECT * FROM orders
    WHERE table_id = 4
    ORDER BY created_at DESC
    LIMIT 10
`).all();

console.log('\n=== ORDERS ON TABLE 4 ===');
console.log(JSON.stringify(orders, null, 2));

// Check daily sheet for table 4
const dailySheet = db.prepare(`
    SELECT * FROM daily_sheet
    WHERE table_id = 4
    ORDER BY timestamp DESC
    LIMIT 10
`).all();

console.log('\n=== DAILY SHEET FOR TABLE 4 ===');
console.log(JSON.stringify(dailySheet, null, 2));

db.close();
