-- Delete ALL records for Jan 30, 2026 from all possible tables
-- This covers daily_sheet and v2_ledger_events

-- First check what exists
SELECT 'CHECKING daily_sheet FOR Jan 30:' as info;
SELECT COUNT(*) as count FROM daily_sheet WHERE substr(timestamp, 1, 10) = '2026-01-30';

SELECT 'CHECKING v2_ledger_events FOR Jan 30:' as info;
SELECT COUNT(*) as count FROM v2_ledger_events WHERE substr(timestamp, 1, 10) = '2026-01-30';

-- Delete from daily_sheet (all possible formats)
DELETE FROM daily_sheet 
WHERE substr(timestamp, 1, 10) = '2026-01-30'
   OR date(timestamp) = '2026-01-30'
   OR timestamp LIKE '2026-01-30%';

-- Delete from v2_ledger_events (all possible formats)
DELETE FROM v2_ledger_events 
WHERE substr(timestamp, 1, 10) = '2026-01-30'
   OR date(timestamp) = '2026-01-30'
   OR timestamp LIKE '2026-01-30%';

-- Verify deletion
SELECT 'VERIFICATION - daily_sheet:' as info;
SELECT 
    substr(timestamp, 1, 10) as date,
    COUNT(*) as count
FROM daily_sheet 
WHERE substr(timestamp, 1, 10) IN ('2026-01-29', '2026-01-30')
GROUP BY substr(timestamp, 1, 10)
ORDER BY date;

SELECT 'VERIFICATION - v2_ledger_events:' as info;
SELECT 
    substr(timestamp, 1, 10) as date,
    COUNT(*) as count
FROM v2_ledger_events 
WHERE substr(timestamp, 1, 10) IN ('2026-01-29', '2026-01-30')
GROUP BY substr(timestamp, 1, 10)
ORDER BY date;
