const Database = require('better-sqlite3');
const path = require('path');
const dbPath = path.join(__dirname, 'data/pos.db');
const db = new Database(dbPath);

const tableIdArg = process.argv[2] ? Number(process.argv[2]) : null;

// Check what action_type values exist in daily_sheet
const actionTypes = db.prepare("SELECT DISTINCT action_type FROM daily_sheet").all();
console.log('Action Types in database:');
console.log(JSON.stringify(actionTypes, null, 2));

// Check if there are any records for today
const today = new Date().toISOString().split('T')[0];
console.log('\nChecking for records on:', today);
const todayRecords = db.prepare("SELECT COUNT(*) as count FROM daily_sheet WHERE DATE(timestamp) = ?").get(today);
console.log('Records for today:', todayRecords);

// Check recent records
const recentRecords = db.prepare("SELECT action_type, DATE(timestamp) as date, COUNT(*) as count FROM daily_sheet GROUP BY action_type, DATE(timestamp) ORDER BY date DESC LIMIT 10").all();
console.log('\nRecent records by action_type:');
console.log(JSON.stringify(recentRecords, null, 2));

// Live table-state check: occupied tables that have zero active orders
console.log('\nTable State Diagnostics (occupied vs active orders):');
const occupiedTables = db.prepare("SELECT id, table_number, waiter_id, status, opened_at, closed_at FROM tables WHERE status = 'occupied' ORDER BY waiter_id, table_number").all();
const activeCountsByTable = db.prepare("SELECT table_id, COUNT(*) as active_count FROM daily_sheet WHERE action_type IN ('order','kitchen_print') GROUP BY table_id").all();
const activeMap = new Map(activeCountsByTable.map(r => [r.table_id, r.active_count]));
const diagnostics = occupiedTables.map(t => ({
  ...t,
  active_count: activeMap.get(t.id) || 0,
}));
console.log(JSON.stringify(diagnostics, null, 2));

if (tableIdArg) {
  console.log(`\nDetailed inspection for table_id=${tableIdArg}`);
  const tableRow = db.prepare("SELECT * FROM tables WHERE id = ?").get(tableIdArg);
  console.log('Table row:');
  console.log(JSON.stringify(tableRow, null, 2));

  const rows = db.prepare(`
    SELECT id, waiter_id, waiter_name, table_id, item_name, qty, price, total_line, terminal_role, action_type, timestamp
    FROM daily_sheet
    WHERE table_id = ?
    ORDER BY datetime(timestamp) DESC
    LIMIT 100
  `).all(tableIdArg);
  console.log('Daily sheet rows (latest 100):');
  console.log(JSON.stringify(rows, null, 2));

  const grouped = db.prepare(`
    SELECT terminal_role, action_type, COUNT(*) as count
    FROM daily_sheet
    WHERE table_id = ?
    GROUP BY terminal_role, action_type
    ORDER BY terminal_role, action_type
  `).all(tableIdArg);
  console.log('Grouped counts (terminal_role x action_type):');
  console.log(JSON.stringify(grouped, null, 2));
}

db.close();
