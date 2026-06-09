-- Add collection tracking to daily sheet
ALTER TABLE daily_sheet ADD COLUMN collected INTEGER DEFAULT 0;
ALTER TABLE daily_sheet ADD COLUMN collected_by TEXT;
ALTER TABLE daily_sheet ADD COLUMN collected_at DATETIME;

CREATE INDEX IF NOT EXISTS idx_daily_sheet_collected ON daily_sheet(collected);
CREATE INDEX IF NOT EXISTS idx_daily_sheet_date ON daily_sheet(date(timestamp));
