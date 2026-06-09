// Move Jan 30 data to Jan 29 business day using direct file access
const fs = require('fs');
const path = require('path');

console.log('🔄 Moving Jan 30 records to Jan 29 business day...');

// Create SQL commands
const sqlCommands = `
-- Show what will be moved
SELECT 'RECORDS TO BE MOVED FROM Jan 30 TO Jan 29:' as info;
SELECT 
    COUNT(*) as total_records,
    GROUP_CONCAT(DISTINCT waiter_name) as waiters,
    MIN(timestamp) as earliest,
    MAX(timestamp) as latest
FROM daily_sheet 
WHERE substr(timestamp, 1, 10) = '2026-01-30';

-- Move records from Jan 30 to Jan 29
UPDATE daily_sheet 
SET timestamp = '2026-01-29' || substr(timestamp, 11)
WHERE substr(timestamp, 1, 10) = '2026-01-30';

-- Also move from v2_ledger_events
UPDATE v2_ledger_events 
SET timestamp = '2026-01-29' || substr(timestamp, 11)
WHERE substr(timestamp, 1, 10) = '2026-01-30';

-- Show the result
SELECT 'AFTER MOVE - RECORDS BY DATE:' as info;
SELECT 
    substr(timestamp, 1, 10) as date,
    COUNT(*) as count
FROM daily_sheet 
WHERE substr(timestamp, 1, 10) IN ('2026-01-29', '2026-01-30')
GROUP BY substr(timestamp, 1, 10)
ORDER BY date;
`;

// Write to SQL file
const sqlFile = path.join(__dirname, 'move_jan30_to_jan29.sql');
fs.writeFileSync(sqlFile, sqlCommands);

console.log(`✅ Created SQL file: ${sqlFile}`);
console.log('\nTo execute this, you need sqlite3. Options:');
console.log('1. Install sqlite3: winget install sqlite');
console.log('2. Run: sqlite3 database/pos.db < move_jan30_to_jan29.sql');
console.log('3. Or use any SQLite GUI tool to execute the SQL');

// Also create a simple batch file
const batchFile = path.join(__dirname, 'move_data.bat');
const batchContent = `@echo off
echo Moving Jan 30 data to Jan 29 business day...
sqlite3 database\\pos.db < move_jan30_to_jan29.sql
echo Done!
pause`;
fs.writeFileSync(batchFile, batchContent);

console.log(`\n✅ Created batch file: ${batchFile}`);
console.log('Run move_data.bat if you have sqlite3.exe in this directory');
