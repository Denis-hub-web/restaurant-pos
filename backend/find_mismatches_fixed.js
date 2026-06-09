const dbManager = require('./database/db');
const db = dbManager.getDatabase();

console.log('--- WAITERS ---');
const waiters = db.prepare('SELECT id, name FROM waiters').all();
console.table(waiters);

console.log('--- DAILY SHEET MISMATCHES ---');
const dsMismatches = db.prepare(`
    SELECT DISTINCT ds.waiter_id, ds.waiter_name, w.name as canonical_name
    FROM daily_sheet ds
    LEFT JOIN waiters w ON ds.waiter_id = w.id
    WHERE ds.waiter_name != w.name OR w.name IS NULL
`).all();
console.table(dsMismatches);

console.log('--- V2 LEDGER MISMATCHES ---');
const v2Mismatches = db.prepare(`
    SELECT DISTINCT v.waiter_id, v.waiter_name, w.name as canonical_name
    FROM v2_ledger_events v
    LEFT JOIN waiters w ON v.waiter_id = w.id
    WHERE v.waiter_name != w.name OR w.name IS NULL
`).all();
console.table(v2Mismatches);
