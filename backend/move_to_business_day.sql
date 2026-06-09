-- Move Jan 30 records to Jan 29 business day
-- This preserves data while fixing business day logic

-- First, show what will be moved
SELECT 'RECORDS TO BE MOVED FROM Jan 30 TO Jan 29:' as info;
SELECT 
    COUNT(*) as total_records,
    GROUP_CONCAT(DISTINCT waiter_name) as waiters,
    MIN(timestamp) as earliest,
    MAX(timestamp) as latest
FROM daily_sheet 
WHERE substr(timestamp, 1, 10) = '2026-01-30';

-- Move records from Jan 30 to Jan 29 (keep same time, change date)
UPDATE daily_sheet 
SET timestamp = '2026-01-29' || substr(timestamp, 11)
WHERE substr(timestamp, 1, 10) = '2026-01-30';

-- Also move from v2_ledger_events if it exists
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

-- Show sample moved records
SELECT 'SAMPLE MOVED RECORDS:' as info;
SELECT 
    timestamp,
    waiter_name,
    item_name,
    action_type,
    total_line
FROM daily_sheet 
WHERE substr(timestamp, 1, 10) = '2026-01-29'
LIMIT 5;
