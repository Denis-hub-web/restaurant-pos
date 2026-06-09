-- Delete all records for Jan 30, 2026 (calendar date)
-- This will remove incorrectly dated records

-- Show what will be deleted first
SELECT 'Records to be deleted:' as info;
SELECT 
    COUNT(*) as total_records,
    GROUP_CONCAT(DISTINCT waiter_name) as waiters,
    GROUP_CONCAT(DISTINCT action_type) as actions
FROM daily_sheet 
WHERE date(timestamp) = '2026-01-30';

-- Show sample records
SELECT 'Sample records to be deleted:' as info;
SELECT 
    timestamp,
    waiter_name,
    item_name,
    action_type,
    total_line
FROM daily_sheet 
WHERE date(timestamp) = '2026-01-30'
LIMIT 5;

-- Uncomment the line below to actually delete
-- DELETE FROM daily_sheet WHERE date(timestamp) = '2026-01-30';

-- Show remaining records after deletion
SELECT 'Records remaining after deletion:' as info;
SELECT 
    date(timestamp) as date,
    COUNT(*) as count
FROM daily_sheet 
WHERE date(timestamp) IN ('2026-01-29', '2026-01-30')
GROUP BY date(timestamp)
ORDER BY date(timestamp);
