-- Find daily_sheet rows saved with calendar date 2026-01-30
-- that actually belong to BUSINESS DAY 2026-01-29 (time before 05:59:01)
-- Business-day cutoff: 05:59:01 EAT

WITH normalized AS (
  SELECT
    id,
    timestamp AS raw_timestamp,
    -- normalize common formats: 'YYYY-MM-DDTHH:MM:SS' -> 'YYYY-MM-DD HH:MM:SS'
    REPLACE(SUBSTR(timestamp, 1, 19), 'T', ' ') AS ts19,
    waiter_id,
    waiter_name,
    table_id,
    item_id,
    item_name,
    qty,
    price,
    total_line,
    terminal_role,
    action_type
  FROM daily_sheet
), classified AS (
  SELECT
    *,
    SUBSTR(ts19, 1, 10) AS cal_date,
    SUBSTR(ts19, 12, 8) AS cal_time,
    CASE
      WHEN SUBSTR(ts19, 12, 8) < '05:59:01' THEN DATE(cal_date, '-1 day')
      ELSE cal_date
    END AS business_date
  FROM normalized
)
SELECT
  'SUMMARY (wrongly saved under 2026-01-30 but belongs to business day 2026-01-29)' AS info,
  COUNT(*) AS wrong_rows
FROM classified
WHERE cal_date = '2026-01-30'
  AND business_date = '2026-01-29';

-- Detailed rows (these are the ones you want to remove)
WITH normalized AS (
  SELECT
    id,
    timestamp AS raw_timestamp,
    REPLACE(SUBSTR(timestamp, 1, 19), 'T', ' ') AS ts19,
    waiter_id,
    waiter_name,
    table_id,
    item_id,
    item_name,
    qty,
    price,
    total_line,
    terminal_role,
    action_type
  FROM daily_sheet
), classified AS (
  SELECT
    *,
    SUBSTR(ts19, 1, 10) AS cal_date,
    SUBSTR(ts19, 12, 8) AS cal_time,
    CASE
      WHEN SUBSTR(ts19, 12, 8) < '05:59:01' THEN DATE(cal_date, '-1 day')
      ELSE cal_date
    END AS business_date
  FROM normalized
)
SELECT
  id,
  raw_timestamp,
  cal_date,
  cal_time,
  business_date,
  terminal_role,
  action_type,
  waiter_name,
  table_id,
  item_name,
  qty,
  price,
  total_line
FROM classified
WHERE cal_date = '2026-01-30'
  AND business_date = '2026-01-29'
ORDER BY raw_timestamp, id;
