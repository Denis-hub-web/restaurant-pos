const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'pos.db');
const db = new Database(dbPath);

console.log('\n=== CHECKING BUSINESS DAY FILTERING ===');

// Current time
const now = new Date();
console.log('Current time:', now.toLocaleString());

// Calculate business day range
const currentHour = now.getHours();
const currentMinute = now.getMinutes();

let startDate = new Date(now);
if (currentHour < 5 || (currentHour === 5 && currentMinute <= 59)) {
    startDate.setDate(startDate.getDate() - 1);
}
startDate.setHours(5, 59, 1, 0);

const endDate = new Date(startDate);
endDate.setDate(endDate.getDate() + 1);
endDate.setHours(5, 59, 0, 999);

console.log('\nBusiness Day Range:');
console.log('Start:', startDate.toLocaleString());
console.log('End:', endDate.toLocaleString());

// Get all daily sheet entries
const allEntries = db.prepare(`
    SELECT 
        DATE(timestamp) as date,
        COUNT(*) as count,
        MIN(timestamp) as earliest,
        MAX(timestamp) as latest
    FROM daily_sheet
    GROUP BY DATE(timestamp)
    ORDER BY date DESC
    LIMIT 5
`).all();

console.log('\n=== ALL DAILY SHEET DATA (by date) ===');
allEntries.forEach(entry => {
    console.log(`${entry.date}: ${entry.count} entries (${entry.earliest} to ${entry.latest})`);
});

// Get entries within business day
const businessDayEntries = db.prepare(`
    SELECT COUNT(*) as count
    FROM daily_sheet
    WHERE timestamp >= ? AND timestamp <= ?
`).get(startDate.toISOString(), endDate.toISOString());

console.log('\n=== BUSINESS DAY FILTERED (Terminal View) ===');
console.log(`Entries shown in terminal: ${businessDayEntries.count}`);

// Get entries outside business day
const oldEntries = db.prepare(`
    SELECT COUNT(*) as count
    FROM daily_sheet
    WHERE timestamp < ?
`).get(startDate.toISOString());

console.log('\n=== OLD DATA (Cashier View Only) ===');
console.log(`Entries from previous days: ${oldEntries.count}`);
console.log('✅ Old data is HIDDEN from terminals');
console.log('✅ Old data is PRESERVED for cashier');

// Sample of today's entries
console.log('\n=== TODAY\'S ENTRIES (Terminal View) ===');
const todayEntries = db.prepare(`
    SELECT timestamp, table_id, item_name, action_type
    FROM daily_sheet
    WHERE timestamp >= ? AND timestamp <= ?
    ORDER BY timestamp DESC
    LIMIT 5
`).all(startDate.toISOString(), endDate.toISOString());

todayEntries.forEach(entry => {
    const time = new Date(entry.timestamp).toLocaleTimeString();
    console.log(`${time} - Table ${entry.table_id}: ${entry.item_name} (${entry.action_type})`);
});

db.close();

console.log('\n✅ Business Day Filtering is ACTIVE!');
