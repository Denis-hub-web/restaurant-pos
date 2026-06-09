const dbManager = require('./database/db');
const { getBusinessDayTimestamp, toBusinessDayDate } = require('./utils/timezone');

console.log('🔧 Fixing daily_sheet dates to use business day logic...');

const db = dbManager.getDatabase();

// Get all records for Jan 30, 2026 (calendar date)
const records = db.prepare(`
    SELECT id, timestamp, waiter_name, item_name, action_type, terminal_role
    FROM daily_sheet
    WHERE date(timestamp) = '2026-01-30'
    ORDER BY timestamp
`).all();

console.log(`Found ${records.length} records for Jan 30, 2026`);

if (records.length === 0) {
    console.log('No records to fix. Exiting.');
    process.exit(0);
}

// Update each record to use business day timestamp
const updateStmt = db.prepare(`
    UPDATE daily_sheet
    SET timestamp = ?
    WHERE id = ?
`);

let updated = 0;

records.forEach(record => {
    // Convert the timestamp to business day date
    const businessDate = toBusinessDayDate(record.timestamp);
    
    // Create new timestamp with business day date but same time
    const time = record.timestamp.slice(11, 19); // HH:MM:SS
    const newTimestamp = `${businessDate} ${time}`;
    
    updateStmt.run(newTimestamp, record.id);
    updated++;
    
    console.log(`Updated record ${record.id}: ${record.timestamp} → ${newTimestamp} (${record.waiter_name} - ${record.item_name})`);
});

console.log(`✅ Updated ${updated} records from Jan 30 to Jan 29 business day`);

// Verify the fix
const verify = db.prepare(`
    SELECT COUNT(*) as count, date(timestamp) as date
    FROM daily_sheet
    WHERE date(timestamp) IN ('2026-01-29', '2026-01-30')
    GROUP BY date(timestamp)
    ORDER BY date
`).all();

console.log('\n📊 Verification:');
verify.forEach(row => {
    console.log(`  ${row.date}: ${row.count} records`);
});

console.log('\n✅ Daily sheet date fix complete!');
