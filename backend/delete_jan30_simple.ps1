# Simple PowerShell script to delete Jan 30 records
# This creates the SQL commands for you to run manually

Write-Host "🔧 Creating SQL commands to delete Jan 30 records..." -ForegroundColor Yellow

# Create SQL content
$sql = @"
-- Preview what will be deleted
SELECT 'RECORDS TO BE DELETED:' as info;
SELECT COUNT(*) as count FROM daily_sheet WHERE date(timestamp) = '2026-01-30';

-- Delete the records
DELETE FROM daily_sheet WHERE date(timestamp) = '2026-01-30';

-- Show remaining records
SELECT 'REMAINING RECORDS:' as info;
SELECT date(timestamp) as date, COUNT(*) as count 
FROM daily_sheet 
WHERE date(timestamp) IN ('2026-01-29', '2026-01-30')
GROUP BY date(timestamp)
ORDER BY date(timestamp);
"@

# Save to file
$sql | Out-File -FilePath "delete_jan30_manual.sql" -Encoding UTF8

Write-Host "✅ Created delete_jan30_manual.sql" -ForegroundColor Green
Write-Host ""
Write-Host "To delete Jan 30 records, you have these options:" -ForegroundColor Cyan
Write-Host ""
Write-Host "Option 1: Install sqlite3 and run:" -ForegroundColor White
Write-Host "  winget install sqlite" -ForegroundColor Gray
Write-Host "  sqlite3 database\pos.db < delete_jan30_manual.sql" -ForegroundColor Gray
Write-Host ""
Write-Host "Option 2: Use any SQLite GUI tool (DB Browser, etc.)" -ForegroundColor White
Write-Host "  Open database\pos.db and execute the SQL commands" -ForegroundColor Gray
Write-Host ""
Write-Host "Option 3: Copy the SQL commands to your preferred tool" -ForegroundColor White
Write-Host ""

# Show the SQL commands
Write-Host "SQL Commands to execute:" -ForegroundColor Yellow
Write-Host $sql
