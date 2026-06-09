# PowerShell script to fix daily sheet dates
Write-Host "🔧 Running daily sheet date fix..." -ForegroundColor Yellow

# Check if sqlite3 is available
try {
    $version = & sqlite3 --version 2>$null
    Write-Host "Found sqlite3: $version" -ForegroundColor Green
} catch {
    Write-Host "❌ sqlite3 not found. Please install sqlite3 or run the SQL manually." -ForegroundColor Red
    Write-Host "Manual command: Get-Content fix_daily_sheet_dates.sql | sqlite3 database\pos.db" -ForegroundColor Yellow
    exit 1
}

# Run the SQL fix
try {
    Get-Content fix_daily_sheet_dates.sql | sqlite3 database\pos.db
    Write-Host "✅ Fix completed successfully!" -ForegroundColor Green
} catch {
    Write-Host "❌ Error running fix." -ForegroundColor Red
    exit 1
}

# Show results
Write-Host "`n📊 Verification results:" -ForegroundColor Cyan
& sqlite3 database\pos.db "SELECT date(timestamp) as business_date, COUNT(*) as record_count FROM daily_sheet WHERE date(timestamp) IN ('2026-01-29', '2026-01-30') GROUP BY date(timestamp) ORDER BY date(timestamp);"
