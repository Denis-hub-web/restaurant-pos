# Delete all Jan 30 records using PowerShell
Write-Host "🔧 Deleting all Jan 30, 2026 records..." -ForegroundColor Yellow

# Check if sqlite3 exists
if (Test-Path ".\sqlite3.exe") {
    Write-Host "Using local sqlite3.exe" -ForegroundColor Green
    $sqlite = ".\sqlite3.exe"
} elseif (Get-Command sqlite3 -ErrorAction SilentlyContinue) {
    Write-Host "Using system sqlite3" -ForegroundColor Green
    $sqlite = "sqlite3"
} else {
    Write-Host "❌ sqlite3 not found. Please install sqlite3 or copy sqlite3.exe to this directory." -ForegroundColor Red
    Write-Host "Download from: https://www.sqlite.org/download.html" -ForegroundColor Yellow
    exit 1
}

# Run the SQL
try {
    Get-Content delete_all_jan30.sql | & $sqlite database\pos.db
    Write-Host "✅ Delete operation completed!" -ForegroundColor Green
} catch {
    Write-Host "❌ Error running delete operation: $_" -ForegroundColor Red
}

# Show final verification
Write-Host "`n📊 Final verification:" -ForegroundColor Cyan
try {
    & $sqlite database\pos.db "SELECT substr(timestamp, 1, 10) as date, COUNT(*) as count FROM daily_sheet WHERE substr(timestamp, 1, 10) IN ('2026-01-29', '2026-01-30') GROUP BY substr(timestamp, 1, 10) ORDER BY date;"
} catch {
    Write-Host "Could not run verification query" -ForegroundColor Yellow
}
