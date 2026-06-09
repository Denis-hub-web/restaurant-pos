const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
const db = new Database(dbPath);

console.log('\n=== TABLES WITH SYSTEM ADMIN ===');
const systemTables = db.prepare(`
    SELECT t.*, w.name as waiter_name 
    FROM tables t
    LEFT JOIN waiters w ON t.waiter_id = w.id
    LIMIT 20
`).all();

console.log(JSON.stringify(systemTables, null, 2));

console.log('\n=== ALL WAITERS ===');
const waiters = db.prepare('SELECT * FROM waiters').all();
console.log(JSON.stringify(waiters, null, 2));

db.close();
