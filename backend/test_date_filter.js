const Database = require('better-sqlite3');
const path = require('path');
const dbPath = path.join(__dirname, 'data/pos.db');
const db = new Database(dbPath);

console.log('Testing date filtering logic...\n');

// Test current date filter implementation
const startDate = '2026-01-21';
const endDate = '2026-01-21';

console.log(`Filter: ${startDate} to ${endDate}\n`);

const query = `
    SELECT *
    FROM daily_sheet
    WHERE action_type = 'bill_print'
    AND date(timestamp) BETWEEN date(?) AND date(?)
    ORDER BY timestamp DESC
`;

const results = db.prepare(query).all(startDate, endDate);

console.log(`Found ${results.length} bills for ${startDate}\n`);

if (results.length > 0) {
    results.forEach(r => {
        console.log(`- ID: ${r.id}, Date: ${r.timestamp.split(' ')[0]}, Waiter: ${r.waiter_name}, Amount: ${r.total_line}`);
    });
} else {
    console.log('No bills found for this date.\n');

    // Show what dates DO have bills
    const allDates = db.prepare(`
        SELECT DISTINCT date(timestamp) as date, COUNT(*) as count
        FROM daily_sheet
        WHERE action_type = 'bill_print'
        GROUP BY date(timestamp)
        ORDER BY date DESC
    `).all();

    console.log('\nDates with bills:');
    allDates.forEach(d => {
        console.log(`  ${d.date}: ${d.count} bills`);
    });
}

db.close();
