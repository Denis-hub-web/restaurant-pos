/**
 * One-off script: Delete daily sheet (v2_ledger_events) data for a given date.
 * Usage: node delete_daily_sheet_by_date.js [YYYY-MM-DD]
 * Example: node delete_daily_sheet_by_date.js 2026-01-30
 */

const path = require('path');
const Database = require('better-sqlite3');

const dbPath = path.join(__dirname, '../data/pos.db');
const dateArg = process.argv[2] || '2026-01-30'; // default: 30/01/2026

// Validate date format YYYY-MM-DD
if (!/^\d{4}-\d{2}-\d{2}$/.test(dateArg)) {
  console.error('Usage: node delete_daily_sheet_by_date.js YYYY-MM-DD');
  process.exit(1);
}

const db = new Database(dbPath);

try {
  // Count rows for this date first
  const count = db.prepare(`
    SELECT COUNT(*) AS n FROM v2_ledger_events
    WHERE date(timestamp) = ?
  `).get(dateArg);

  const n = count?.n ?? 0;
  if (n === 0) {
    console.log(`No daily sheet (v2_ledger_events) records found for ${dateArg}. Nothing to delete.`);
    db.close();
    process.exit(0);
  }

  const result = db.prepare(`
    DELETE FROM v2_ledger_events
    WHERE date(timestamp) = ?
  `).run(dateArg);

  console.log(`Deleted ${result.changes} daily sheet (v2_ledger_events) record(s) for date ${dateArg}.`);
  db.close();
} catch (err) {
  console.error('Error:', err.message);
  db.close();
  process.exit(1);
}
