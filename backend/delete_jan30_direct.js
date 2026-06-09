// Direct deletion without better-sqlite3 - using file system approach
const fs = require('fs');
const path = require('path');

console.log('🔧 Creating SQL command to delete Jan 30 records...');

// Create a temporary SQL file
const sqlContent = `
-- Preview records to be deleted
SELECT 'RECORDS TO BE DELETED:' as info;
SELECT COUNT(*) as count FROM daily_sheet WHERE date(timestamp) = '2026-01-30';

-- Delete the records
DELETE FROM daily_sheet WHERE date(timestamp) = '2026-01-30';

-- Show remaining records
SELECT 'REMAINING RECORDS:' as info;
SELECT date(timestamp) as date, COUNT(*) as count 
FROM daily_sheet 
WHERE date(timestamp) IN ('2026-01-29', '2026-01-30')
GROUP BY date(timestamp)
ORDER BY date(timestamp);
`;

// Write SQL to file
const sqlFile = path.join(__dirname, 'temp_delete.sql');
fs.writeFileSync(sqlFile, sqlContent);

console.log(`✅ Created SQL file: ${sqlFile}`);
console.log('\nTo execute this SQL, you need to:');
console.log('1. Install sqlite3 command line tool');
console.log('2. Run: sqlite3 database/pos.db < temp_delete.sql');
console.log('\nOr manually copy the SQL commands and run them in your preferred SQLite tool.');
