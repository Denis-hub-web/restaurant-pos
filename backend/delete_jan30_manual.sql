-- Preview what will be deleted
SELECT COUNT(*) as count FROM daily_sheet WHERE date(timestamp) = '2026-01-30';

-- Delete the records
DELETE FROM daily_sheet WHERE date(timestamp) = '2026-01-30';

-- Show remaining records
SELECT date(timestamp) as date, COUNT(*) as count 
FROM daily_sheet 
WHERE date(timestamp) IN ('2026-01-29', '2026-01-30')
GROUP BY date(timestamp)
ORDER BY date(timestamp);
