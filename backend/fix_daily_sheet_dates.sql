-- Fix daily_sheet dates to use business day logic
-- Update records from Jan 30 to Jan 29 for times before 05:59:01

-- Update records where time is before 05:59:01 (belongs to previous business day)
UPDATE daily_sheet
SET timestamp = '2026-01-29' || substr(timestamp, 11, 9)
WHERE date(timestamp) = '2026-01-30'
  AND substr(timestamp, 12, 8) < '05:59:01';

-- Show verification
SELECT 
    date(timestamp) as business_date,
    COUNT(*) as record_count,
    GROUP_CONCAT(substr(timestamp, 12, 8)) as sample_times
FROM daily_sheet 
WHERE date(timestamp) IN ('2026-01-29', '2026-01-30')
GROUP BY date(timestamp)
ORDER BY date(timestamp);
