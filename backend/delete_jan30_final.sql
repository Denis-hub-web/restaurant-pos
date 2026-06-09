-- FINAL DELETE SCRIPT - This will permanently delete Jan 30 records
-- Run this only after reviewing the preview

-- Delete all records for Jan 30, 2026
DELETE FROM daily_sheet WHERE date(timestamp) = '2026-01-30';

-- Show what remains
SELECT 
    date(timestamp) as date,
    COUNT(*) as count
FROM daily_sheet 
WHERE date(timestamp) IN ('2026-01-29', '2026-01-30')
GROUP BY date(timestamp)
ORDER BY date(timestamp);
