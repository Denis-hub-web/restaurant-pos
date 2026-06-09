-- Check all records with Jan 30 in any format
SELECT 'ALL RECORDS WITH 2026-01-30:' as info;
SELECT 
    timestamp,
    date(timestamp) as date_only,
    substr(timestamp, 1, 10) as date_part,
    waiter_name,
    item_name,
    action_type
FROM daily_sheet 
WHERE substr(timestamp, 1, 10) = '2026-01-30'
   OR date(timestamp) = '2026-01-30'
ORDER BY timestamp;

-- Check all records count by date
SELECT 'RECORD COUNT BY DATE:' as info;
SELECT 
    substr(timestamp, 1, 10) as date,
    COUNT(*) as count
FROM daily_sheet 
GROUP BY substr(timestamp, 1, 10)
ORDER BY date;
