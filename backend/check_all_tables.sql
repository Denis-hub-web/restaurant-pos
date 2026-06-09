-- Check all tables that might have timestamps
SELECT 'CHECKING daily_sheet TABLE:' as info;
SELECT COUNT(*) as total_records FROM daily_sheet;

-- Show sample records from daily_sheet
SELECT 'SAMPLE RECORDS FROM daily_sheet:' as info;
SELECT 
    timestamp,
    substr(timestamp, 1, 10) as date_part,
    waiter_name,
    action_type
FROM daily_sheet 
LIMIT 5;

-- Check if there are any records at all
SELECT 'TOTAL RECORDS IN daily_sheet:' as info;
SELECT COUNT(*) as count FROM daily_sheet;

-- Check v2_ledger_events table (if it exists)
SELECT 'CHECKING v2_ledger_events TABLE:' as info;
SELECT COUNT(*) as total_records FROM v2_ledger_events;

-- Show sample records from v2_ledger_events
SELECT 'SAMPLE RECORDS FROM v2_ledger_events:' as info;
SELECT 
    timestamp,
    substr(timestamp, 1, 10) as date_part,
    action,
    item_name
FROM v2_ledger_events 
LIMIT 5;
